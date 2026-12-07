import { mkdtemp, mkdir, readdir, readFile, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ActivityLog, MAX_EVENTS } from '../src/main/activity-log'
import { migrateAudio, pruneAudio } from '../src/main/audio-retention'
import { meetingTitles } from '../src/main/detector/calls'
import { MeetingDetector } from '../src/main/detector/index'
import { defaultMicChanged, reconnectDelayMs } from '../src/shared/devices'
import { dict } from '../src/shared/i18n'
import type { ActivityKind } from '../src/shared/types'

const dirs: string[] = []
const tmp = async (): Promise<string> => {
  const d = await mkdtemp(join(tmpdir(), 'tfb-res-'))
  dirs.push(d)
  return d
}
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })))
})

describe('microfone trocado no meio da gravação', () => {
  const devices = (group: string) => [
    { kind: 'audioinput', deviceId: 'default', groupId: group },
    { kind: 'audioinput', deviceId: 'abc', groupId: 'laptop' },
    { kind: 'audiooutput', deviceId: 'default', groupId: 'speakers' }
  ]
  it('percebe quando o padrão passa a ser outro aparelho', () => {
    expect(defaultMicChanged('laptop', devices('headset'))).toBe(true)
    expect(defaultMicChanged('laptop', devices('laptop'))).toBe(false)
  })
  it('sem como saber, não troca', () => {
    expect(defaultMicChanged(undefined, devices('headset'))).toBe(false)
    expect(defaultMicChanged('laptop', [{ kind: 'audioinput', deviceId: 'abc', groupId: 'x' }])).toBe(false)
    expect(defaultMicChanged('laptop', devices(''))).toBe(false)
  })
  it('tenta reabrir cada vez mais espaçado, até 15 s', () => {
    expect([0, 1, 2, 3, 4, 10].map(reconnectDelayMs)).toEqual([1_000, 2_000, 4_000, 8_000, 15_000, 15_000])
  })
})

describe('áudio guardado', () => {
  it('quem não guardava passa a guardar 30 dias; quem guardava continua para sempre', () => {
    expect(migrateAudio({ keepAudio: false })).toEqual({ audioDays: 30 })
    expect(migrateAudio({})).toEqual({ audioDays: 30 })
    expect(migrateAudio({ keepAudio: true })).toEqual({ audioDays: -1 })
    expect(migrateAudio({ keepAudio: false, audioDays: 7 })).toEqual({})
  })

  it('apaga só gravações prontas há mais tempo que o prazo', async () => {
    const audio = await tmp()
    const now = new Date('2026-12-07T12:00:00Z').getTime()
    const day = 24 * 60 * 60 * 1000
    const make = async (name: string, doneAt?: number): Promise<void> => {
      await mkdir(join(audio, name))
      await writeFile(join(audio, name, 'mic.webm'), 'x')
      if (doneAt !== undefined) await writeFile(join(audio, name, 'done.json'), JSON.stringify({ notePath: 'a.md', at: new Date(doneAt).toISOString() }))
    }
    await make('old', now - 31 * day)
    await make('recent', now - 2 * day)
    await make('failed') // sem done.json: na fila ou com erro, nunca apaga
    await make('bad-date')
    await writeFile(join(audio, 'bad-date', 'done.json'), '{')
    const t = new Date(now - 40 * day)
    await utimes(join(audio, 'bad-date', 'done.json'), t, t)

    expect(await pruneAudio(audio, 30, now)).toBe(2)
    expect((await readdir(audio)).sort()).toEqual(['failed', 'recent'])
    expect(await pruneAudio(audio, -1, now)).toBe(0)
    expect(await pruneAudio(join(audio, 'nope'), 30, now)).toBe(0)
  })
})

describe('histórico de detecção', () => {
  it('guarda, devolve o mais recente primeiro e corta o arquivo quando cresce', async () => {
    const file = join(await tmp(), 'sub', 'activity.jsonl')
    let n = 0
    const log = new ActivityLog(file, () => new Date(Date.UTC(2026, 11, 7, 0, 0, n++)))
    log.add({ kind: 'call-start', app: 'Microsoft Teams', title: 'Daily' })
    log.add({ kind: 'rec-start', app: 'Microsoft Teams', reason: 'auto' })
    const recent = await log.recent()
    expect(recent.map((e) => e.kind)).toEqual(['rec-start', 'call-start'])
    expect(recent[1].title).toBe('Daily')

    for (let i = 0; i < MAX_EVENTS * 1.3; i++) log.add({ kind: 'resume' })
    await log.flush()
    const lines = (await readFile(file, 'utf8')).split('\n').filter(Boolean)
    expect(lines.length).toBeLessThanOrEqual(MAX_EVENTS * 1.25 + 1)
    expect(lines.length).toBeGreaterThanOrEqual(MAX_EVENTS)
  })

  it('ignora linha cortada', async () => {
    const file = join(await tmp(), 'activity.jsonl')
    await writeFile(file, '{"at":"x","kind":"resume"}\n{"at":"y","ki')
    const log = new ActivityLog(file)
    expect((await log.recent()).map((e) => e.kind)).toEqual(['resume'])
  })

  it('descreve todos os tipos de evento nos dois idiomas', () => {
    const kinds: ActivityKind[] = ['signals', 'call-start', 'call-end', 'call-switch', 'rec-start', 'rec-stop', 'rec-retry', 'rec-failed', 'input', 'recovered', 'suspend', 'resume', 'audio-pruned']
    for (const lang of ['pt', 'en'] as const) {
      for (const kind of kinds) expect(dict(lang).activity.describe({ at: '', kind, app: 'Teams' })).toBeTruthy()
    }
    expect(dict('pt').activity.describe({ at: '', kind: 'signals', apps: ['Microsoft Teams'], windows: ['ms-teams.exe: Daily | Microsoft Teams'] })).toBe(
      'Microfone aberto: Microsoft Teams · janelas: ms-teams.exe: Daily | Microsoft Teams'
    )
  })

  it('guarda os títulos do Teams e só as abas de reunião do navegador', () => {
    const titles = meetingTitles([
      { exe: 'ms-teams.exe', title: 'Chat | Fulano | Microsoft Teams' },
      { exe: 'ms-teams.exe', title: 'Daily | Microsoft Teams' },
      { exe: 'chrome.exe', title: 'Meet - abc-defg-hij - Google Chrome' },
      { exe: 'chrome.exe', title: 'Banco - Extrato - Google Chrome' },
      { exe: 'msedgewebview2.exe', title: 'Outro app' },
      { exe: 'ms-teams.exe', title: '  ' }
    ])
    expect(titles).toEqual(['chrome.exe: Meet - abc-defg-hij - Google Chrome', 'ms-teams.exe: Chat | Fulano | Microsoft Teams', 'ms-teams.exe: Daily | Microsoft Teams'])
  })

  it('o detector avisa só quando microfone ou janelas mudam', () => {
    const d = new MeetingDetector()
    const seen: unknown[] = []
    d.on('signals', (s) => seen.push(s))
    const teams = { appId: 'teams', appName: 'Microsoft Teams' }
    const w = [{ exe: 'ms-teams.exe', title: 'Daily | Microsoft Teams' }]
    d.update([teams], 0, w)
    d.update([teams], 1_000, w)
    d.update([teams], 2_000, w)
    d.update([], 3_000, w)
    expect(seen).toEqual([
      { apps: ['Microsoft Teams'], windows: ['ms-teams.exe: Daily | Microsoft Teams'] },
      { apps: [], windows: ['ms-teams.exe: Daily | Microsoft Teams'] }
    ])
  })
})
