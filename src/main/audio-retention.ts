import { existsSync } from 'node:fs'
import { readdir, readFile, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { DONE_FILE } from './recovery'

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Até a 0.4.0 o áudio era apagado quando a nota ficava pronta (ou guardado para sempre).
 * Agora fica 30 dias, para dar para refazer uma transcrição; quem guardava tudo continua guardando.
 */
export function migrateAudio(stored: { keepAudio?: boolean; audioDays?: number }): { audioDays?: number } {
  if (stored.audioDays !== undefined) return {}
  return { audioDays: stored.keepAudio ? -1 : 30 }
}

/**
 * Apaga o áudio das gravações que já viraram nota há mais de `days` dias.
 * Só mexe em pastas com `done.json`: gravação em andamento, na fila ou com erro fica.
 * Devolve quantas pastas foram apagadas.
 */
export async function pruneAudio(audioDir: string, days: number, now = Date.now()): Promise<number> {
  if (days < 0 || !existsSync(audioDir)) return 0
  let removed = 0
  for (const entry of await readdir(audioDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const dir = join(audioDir, entry.name)
    const done = join(dir, DONE_FILE)
    if (!existsSync(done)) continue
    let at: number
    try {
      at = new Date((JSON.parse(await readFile(done, 'utf8')) as { at?: string }).at ?? '').getTime()
    } catch {
      at = NaN
    }
    if (Number.isNaN(at)) at = (await stat(done)).mtimeMs
    if (now - at < days * DAY_MS) continue
    await rm(dir, { recursive: true, force: true }).catch(() => undefined)
    removed++
  }
  return removed
}
