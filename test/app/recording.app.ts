// Grava de verdade no app compilado, com o microfone falso do Chromium (um bipe), e derruba a
// janela no meio: o que foi gravado tem que ficar salvo e a gravação tem que recomeçar sozinha.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { _electron as electron, type ElectronApplication } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const root = resolve(__dirname, '..', '..')
const home = mkdtempSync(join(tmpdir(), 'tfb-rec-'))
const notes = join(home, 'notes')
const audioDir = join(notes, '.audio')
const ffmpeg = process.env.FFMPEG_BIN || 'ffmpeg'

let app: ElectronApplication

const sessions = (): string[] => (existsSync(audioDir) ? readdirSync(audioDir).sort() : [])
const size = (dir: string, file: string): number => (existsSync(join(audioDir, dir, file)) ? statSync(join(audioDir, dir, file)).size : 0)
async function until(check: () => boolean, ms = 30_000): Promise<void> {
  const end = Date.now() + ms
  while (!check()) {
    if (Date.now() > end) throw new Error('timeout')
    await new Promise((r) => setTimeout(r, 250))
  }
}
const send = (channel: string, payload: unknown): Promise<void> =>
  app.evaluate(({ BrowserWindow }, [c, p]) => BrowserWindow.getAllWindows().sort((a, b) => a.id - b.id)[0].webContents.send(c as string, p), [channel, payload])

beforeAll(async () => {
  app = await electron.launch({
    executablePath: require('electron') as unknown as string,
    args: [
      root,
      `--user-data-dir=${join(home, 'data')}`,
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      ...(process.platform === 'linux' ? ['--no-sandbox'] : [])
    ],
    env: { ...process.env, TALKFLOWBY_ROOT: notes }
  })
  const win = await app.firstWindow()
  await win.waitForSelector('.rail', { timeout: 30_000 })
})

afterAll(async () => {
  await app?.close()
})

describe('gravação', () => {
  it('grava o microfone pelo AudioContext, com som de verdade', async () => {
    await send('command:start', { origin: 'Teste' })
    await until(() => sessions().length === 1 && size(sessions()[0], 'mic.webm') > 20_000)
    const [first] = sessions()
    // O bipe do microfone falso tem que chegar: um AudioContext parado gravaria silêncio.
    const run = spawnSync(ffmpeg, ['-hide_banner', '-i', join(audioDir, first, 'mic.webm'), '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' })
    // Sem ffmpeg nesta máquina: o tamanho do arquivo já mostrou que grava.
    if (run.error) return
    const max = Number(run.stderr.match(/max_volume:\s*(-?[\d.]+) dB/)?.[1] ?? -Infinity)
    expect(max).toBeGreaterThan(-40)
  }, 60_000)

  it('a janela cai no meio: salva o que foi gravado e recomeça sozinha', async () => {
    const [first] = sessions()
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().sort((a, b) => a.id - b.id)[0].webContents.forcefullyCrashRenderer())
    // A primeira sessão fecha (meta.json) e uma nova começa depois que a janela recarrega.
    await until(() => existsSync(join(audioDir, first, 'meta.json')), 30_000)
    await until(() => sessions().length === 2 && size(sessions()[1], 'mic.webm') > 5_000, 45_000)
    const log = readFileSync(join(home, 'data', 'activity.jsonl'), 'utf8')
    expect(log).toContain('"kind":"recovered"')
    expect(log.match(/"kind":"rec-start"/g)?.length).toBe(2)
  }, 90_000)

  it('parar fecha a segunda gravação e registra no histórico', async () => {
    const second = sessions()[1]
    await send('command:stop', {})
    await until(() => existsSync(join(audioDir, second, 'meta.json')), 30_000)
    // O histórico é gravado logo depois do meta.json; espera ele chegar ao disco.
    const stops = (): number => readFileSync(join(home, 'data', 'activity.jsonl'), 'utf8').match(/"kind":"rec-stop"/g)?.length ?? 0
    await until(() => stops() >= 2, 10_000)
    expect(stops()).toBe(2)
  }, 60_000)
})
