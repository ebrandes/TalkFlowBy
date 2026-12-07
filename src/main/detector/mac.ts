import { spawn, type ChildProcess } from 'node:child_process'
import { createInterface } from 'node:readline'
import type { DetectedMeeting } from '../../shared/types'
import { matchMac } from './apps'
import type { WindowInfo } from './calls'

/** Bundle ID no Mac → o nome do programa como o Windows informa, que é o que `calls.ts` entende. */
const MAC_EXES: [string, string][] = [
  ['com.microsoft.teams', 'ms-teams.exe'],
  ['com.google.chrome', 'chrome.exe'],
  ['com.microsoft.edgemac', 'msedge.exe'],
  ['org.mozilla.firefox', 'firefox.exe'],
  ['com.brave.browser', 'brave.exe'],
  ['company.thebrowser.browser', 'arc.exe'],
  ['com.apple.safari', 'safari'],
  ['us.zoom.xos', 'zoom.exe']
]

export function macExe(bundleId: string): string | null {
  const id = bundleId.toLowerCase()
  return MAC_EXES.find(([prefix]) => id.startsWith(prefix))?.[1] ?? null
}

export interface MacReport {
  apps: DetectedMeeting[]
  /** Títulos das janelas dos apps de reunião; ausente sem a permissão de Gravação de Tela ou em helpers antigos. */
  windows?: WindowInfo[]
}

/** Lê uma linha do `micwatch` do Mac: apps com o microfone aberto e, quando dá, os títulos das janelas. */
export function parseMacReport(line: string): MacReport | null {
  const apps = meetingsFromReport(line)
  if (!apps) return null
  try {
    const report = JSON.parse(line) as { windows?: { bundleId?: unknown; title?: unknown }[] }
    if (!Array.isArray(report.windows)) return { apps }
    const windows: WindowInfo[] = []
    for (const w of report.windows) {
      if (typeof w.bundleId !== 'string' || typeof w.title !== 'string') continue
      const exe = macExe(w.bundleId)
      if (exe) windows.push({ exe, title: w.title })
    }
    return { apps, windows }
  } catch {
    return { apps }
  }
}

export function meetingsFromReport(line: string): DetectedMeeting[] | null {
  try {
    const report = JSON.parse(line) as { apps?: { bundleId: string }[] }
    const seen = new Map<string, DetectedMeeting>()
    for (const app of report.apps ?? []) {
      const m = matchMac(app.bundleId)
      if (m) seen.set(m.appId, m)
    }
    return [...seen.values()]
  } catch {
    return null
  }
}

/** Mantém o `micwatch` rodando e avisa a cada mudança. Reinicia se ele cair. */
export function watchMac(binary: string, onChange: (report: MacReport) => void): () => void {
  return watchHelper(binary, parseMacReport, onChange)
}

/** Roda um `micwatch` (Mac ou Windows) que imprime uma linha por relatório; reinicia se ele cair. */
export function watchHelper<T>(binary: string, parse: (line: string) => T | null, onChange: (report: T) => void): () => void {
  let child: ChildProcess | null = null
  let stopped = false
  let restartTimer: NodeJS.Timeout | null = null

  const startChild = (): void => {
    child = spawn(binary, ['2'], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true })
    const rl = createInterface({ input: child.stdout! })
    rl.on('line', (line) => {
      const report = parse(line)
      if (report) onChange(report)
    })
    // Sem isso, um antivírus bloqueando o helper derrubaria o processo principal.
    child.on('error', () => {})
    child.on('exit', () => {
      if (!stopped) restartTimer = setTimeout(startChild, 5000)
    })
  }

  startChild()
  return () => {
    stopped = true
    if (restartTimer) clearTimeout(restartTimer)
    child?.kill()
  }
}
