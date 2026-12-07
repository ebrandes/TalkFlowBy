// Ouvir um trecho da reunião: acha a gravação da nota e corta alguns minutos a partir da fala,
// com as duas trilhas (você e os outros) misturadas. O áudio fica guardado por `audioDays` dias.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { DONE_FILE, startFromDirName } from './recovery'
import { ffmpegPath } from './setup/binaries'

/** Quanto toca de cada vez; clicar em outra fala corta de novo dali. */
export const CLIP_SEC = 180
/** Começa um pouco antes, para não cortar a primeira palavra. */
const LEAD_SEC = 0.5

const pad = (n: number): string => String(n).padStart(2, '0')
/** "2026-12-07 10:00", como no cabeçalho da nota, na hora local. */
export function localStamp(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Data do cabeçalho da nota (`data:` ou `date:`). */
export function noteStamp(markdown: string): string | null {
  const front = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  const m = front?.[1].match(/^(?:data|date):\s*"?(\d{4}-\d{2}-\d{2} \d{2}:\d{2})/m)
  return m?.[1] ?? null
}

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as T
  } catch {
    return null
  }
}

const hasAudio = async (dir: string): Promise<boolean> => {
  for (const f of ['mic.webm', 'system.webm']) {
    const s = await stat(join(dir, f)).catch(() => null)
    if (s && s.size >= 2048) return true
  }
  return false
}

/**
 * Pasta da gravação de uma nota: a que diz no `done.json` que virou esta nota; se a nota foi
 * renomeada, a que começou no mesmo minuto que a data do cabeçalho.
 */
export async function findSessionDir(audioDir: string, notePath: string, markdown: string): Promise<string | null> {
  if (!existsSync(audioDir)) return null
  const entries = (await readdir(audioDir, { withFileTypes: true })).filter((e) => e.isDirectory())
  const stamp = noteStamp(markdown)
  let byDate: string | null = null
  for (const e of entries) {
    const dir = join(audioDir, e.name)
    const done = await readJson<{ notePath?: string }>(join(dir, DONE_FILE))
    if (done?.notePath === notePath && (await hasAudio(dir))) return dir
    const start = startFromDirName(e.name)
    if (!byDate && stamp && start && localStamp(start) === stamp && (await hasAudio(dir))) byDate = dir
  }
  return byDate
}

/** Argumentos do ffmpeg: as trilhas que existem, a partir de `fromSec`, misturadas em Opus. */
export function clipArgs(inputs: string[], fromSec: number, seconds = CLIP_SEC): string[] {
  const from = Math.max(0, fromSec - LEAD_SEC).toFixed(2)
  const args = ['-hide_banner', '-loglevel', 'error']
  for (const input of inputs) args.push('-ss', from, '-t', String(seconds), '-i', input)
  if (inputs.length > 1) args.push('-filter_complex', `amix=inputs=${inputs.length}:duration=longest:normalize=0`)
  args.push('-ac', '1', '-c:a', 'libopus', '-b:a', '48k', '-f', 'ogg', 'pipe:1')
  return args
}

/** Corta o trecho e devolve os bytes (ogg/opus). */
export async function audioClip(dir: string, fromSec: number, seconds = CLIP_SEC): Promise<Buffer> {
  const inputs: string[] = []
  for (const f of ['mic.webm', 'system.webm']) {
    const s = await stat(join(dir, f)).catch(() => null)
    if (s && s.size >= 2048) inputs.push(join(dir, f))
  }
  if (!inputs.length) throw new Error('no-audio')
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath(), clipArgs(inputs, fromSec, seconds), { windowsHide: true })
    const out: Buffer[] = []
    let err = ''
    child.stdout.on('data', (d: Buffer) => out.push(d))
    child.stderr.on('data', (d) => (err += d))
    child.on('error', reject)
    child.on('close', (code) => {
      const data = Buffer.concat(out)
      if (code === 0 && data.length > 0) resolve(data)
      else reject(new Error(`ffmpeg falhou: ${err.trim() || code}`))
    })
  })
}
