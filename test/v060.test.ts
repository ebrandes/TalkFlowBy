import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MeetingDetector, START_AFTER_MS, type CallInfo } from '../src/main/detector/index'
import { macExe, parseMacReport } from '../src/main/detector/mac'
import { cosine, forgetPerson, learnNames, matchVoices, rememberNote, renameNotePath, VoiceStore, type VoiceFile } from '../src/main/voices/prints'
import { speakerSamples } from '../src/main/voices/diarize'
import { nameVoices } from '../src/main/pipeline/run'
import { clipArgs, findSessionDir, localStamp, noteStamp } from '../src/main/playback'
import { CHANGELOG, releasesSince } from '../src/shared/changelog'
import { renameSpeakers, speakerLabels } from '../src/shared/speakers'
import { buildMeetingMarkdown } from '../src/main/pipeline/markdown'
import { pt } from '../src/shared/i18n/pt'
import type { Segment } from '../src/shared/types'
import { ffmpegPath } from '../src/main/setup/binaries'

function canRunFfmpeg(): boolean {
  try {
    return existsSync(ffmpegPath())
  } catch {
    return false
  }
}

describe('Mac: títulos das janelas', () => {
  it('traduz o bundle ID e lê as janelas', () => {
    expect(macExe('com.microsoft.teams2')).toBe('ms-teams.exe')
    expect(macExe('com.google.Chrome')).toBe('chrome.exe')
    expect(macExe('com.apple.Music')).toBeNull()
    const r = parseMacReport(
      '{"apps":[{"bundleId":"com.microsoft.teams2","pid":1}],"windows":[{"bundleId":"com.microsoft.teams2","title":"Daily | Microsoft Teams"},{"bundleId":"com.apple.Music","title":"x"}]}'
    )
    expect(r?.apps).toEqual([{ appId: 'teams', appName: 'Microsoft Teams' }])
    expect(r?.windows).toEqual([{ exe: 'ms-teams.exe', title: 'Daily | Microsoft Teams' }])
    // Sem a permissão de Gravação de Tela não vem a lista: fica como antes.
    expect(parseMacReport('{"apps":[]}')?.windows).toBeUndefined()
    expect(parseMacReport('lixo')).toBeNull()
  })

  it('separa duas chamadas seguidas do Teams no Mac', () => {
    const d = new MeetingDetector()
    const ev: string[] = []
    const name = (c: CallInfo): string => `${c.appId}(${c.title ?? ''})`
    d.on('start', (c) => ev.push(`start:${name(c)}`))
    d.on('switch', (a, b) => ev.push(`switch:${name(a)}>${name(b)}`))
    const feed = (from: number, to: number, line: string): number => {
      const r = parseMacReport(line)!
      for (let t = from; t <= to; t += 1000) d.update(r.apps, t, r.windows)
      return to
    }
    const report = (mic: boolean, title?: string): string =>
      JSON.stringify({
        apps: mic ? [{ bundleId: 'com.microsoft.teams2', pid: 1 }] : [],
        windows: [{ bundleId: 'com.microsoft.teams2', title: 'Chat | Microsoft Teams' }, ...(title ? [{ bundleId: 'com.microsoft.teams2', title: `${title} | Microsoft Teams` }] : [])]
      })
    let t = feed(0, START_AFTER_MS + 30_000, report(true, 'Daily'))
    t = feed(t + 1000, t + 5000, report(false))
    feed(t + 1000, t + 20_000, report(true, 'Cliente X'))
    expect(ev).toEqual(['start:teams(Daily)', 'switch:teams(Daily)>teams(Cliente X)'])
  })
})

const v = (...xs: number[]): number[] => xs

describe('vozes lembradas', () => {
  const ana = v(1, 0, 0, 0)
  const bia = v(0, 1, 0, 0)
  it('reconhece cada pessoa numa voz só', () => {
    const people = [
      { name: 'Ana', prints: [ana], updatedAt: '' },
      { name: 'Bia', prints: [bia], updatedAt: '' }
    ]
    expect(cosine(ana, ana)).toBeCloseTo(1)
    expect(matchVoices({ '1': v(0.9, 0.1, 0, 0), '2': v(0.1, 0.95, 0, 0), '3': v(0, 0, 1, 0) }, people)).toEqual({ '1': 'Ana', '2': 'Bia' })
    // Duas vozes parecidas com a Ana: só a mais parecida fica com o nome.
    expect(matchVoices({ '1': v(0.8, 0.2, 0.1, 0), '2': v(0.95, 0, 0.05, 0) }, people)).toEqual({ '2': 'Ana' })
    // Dúvida entre duas pessoas: não arrisca.
    expect(matchVoices({ '1': v(0.7, 0.7, 0, 0) }, people)).toEqual({})
  })

  it('aprende o nome dado na nota e esquece quando pedem', () => {
    let f: VoiceFile = { version: 1, people: [], notes: {} }
    f = rememberNote(f, 'R/a.md', { 'Outros 1': ana, 'Outros 2': bia })
    f = learnNames(f, 'R/a.md', { 'Outros 1': 'Ana' })
    expect(f.people.map((p) => p.name)).toEqual(['Ana'])
    expect(Object.keys(f.notes['R/a.md'].voices).sort()).toEqual(['Ana', 'Outros 2'])
    // Corrigir o nome dado: a impressão vai para a pessoa certa.
    f = learnNames(f, 'R/a.md', { Ana: 'Bia' })
    expect(f.people.find((p) => p.name === 'Bia')?.prints).toEqual([ana])
    f = renameNotePath(f, 'R/a.md', 'R/b.md')
    expect(f.notes['R/b.md']).toBeDefined()
    expect(forgetPerson(f, 'bia').people.map((p) => p.name)).toEqual(['Ana'])
  })

  it('guarda em arquivo', async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'tfb-voices-')), 'voices.json')
    const store = new VoiceStore(file)
    await store.update((f) => rememberNote(f, 'n.md', { Outros: ana }))
    await store.update((f) => learnNames(f, 'n.md', { Outros: 'Ana' }))
    expect(await new VoiceStore(file).people()).toEqual([expect.objectContaining({ name: 'Ana', samples: 1 })])
  })

  it('junta a fala de uma voz para tirar a impressão', () => {
    const samples = Float32Array.from({ length: 100 }, (_, i) => i)
    const out = speakerSamples(samples, 10, [
      { start: 0, end: 2, speaker: 1 },
      { start: 2, end: 2.5, speaker: 1 },
      { start: 3, end: 6, speaker: 1 },
      { start: 6, end: 9, speaker: 2 }
    ], 1)
    expect(Array.from(out.slice(0, 3))).toEqual([30, 31, 32])
    expect(out.length).toBe(50)
  })

  it('a nota sai com o nome da voz reconhecida', async () => {
    const seg = (start: number, text: string): Segment => ({ speaker: 'Outros', start, end: start + 3, text })
    const others = [seg(0, 'Bom dia'), seg(10, 'Oi'), seg(20, 'Vamos lá')]
    const found = {
      turns: [
        { start: 0, end: 5, speaker: 7 },
        { start: 9, end: 15, speaker: 3 },
        { start: 19, end: 25, speaker: 7 }
      ],
      prints: { 7: ana, 3: bia }
    }
    const named = await nameVoices(others, found, async (p): Promise<Record<string, string>> => (p['1'] === ana ? { '1': 'Ana' } : {}), 'Outros')
    expect(named.segments.map((s) => s.name ?? `Outros ${s.voice}`)).toEqual(['Ana', 'Outros 2', 'Ana'])
    expect(Object.keys(named.prints).sort()).toEqual(['Ana', 'Outros 2'])
    const md = buildMeetingMarkdown({ startedAt: new Date(2026, 11, 7, 10), durationSec: 60 }, null, named.segments.map((s) => ({ ...s })), pt.doc)
    expect(md).toContain('**00:00 · Ana:** Bom dia')
    expect(speakerLabels(md)).toEqual(['Ana', 'Outros 2'])
    expect(renameSpeakers(md, { Ana: 'Bia' })).toContain('**00:20 · Bia:** Vamos lá')
    // Uma voz só: o nome vale para todo "Outros".
    const single = await nameVoices([seg(0, 'Oi')], { turns: [{ start: 0, end: 4, speaker: 2 }], prints: { 2: bia } }, async () => ({ '0': 'Bia' }), 'Outros')
    expect(single.segments[0].name).toBe('Bia')
    expect(single.prints).toEqual({ Bia: bia })
  })
})

describe('ouvir o trecho', () => {
  it('acha a gravação da nota, mesmo renomeada', async () => {
    const root = mkdtempSync(join(tmpdir(), 'tfb-play-'))
    const start = new Date(2026, 11, 7, 10, 0, 12)
    const id = start.toISOString().replace(/[:.]/g, '-')
    const dir = join(root, '.audio', id)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'system.webm'), Buffer.alloc(4096))
    writeFileSync(join(dir, 'done.json'), JSON.stringify({ notePath: 'Reuniões/a.md' }))
    const md = `---\ndata: ${localStamp(start)}\n---\n\n# A\n`
    expect(noteStamp(md)).toBe(localStamp(start))
    expect(await findSessionDir(join(root, '.audio'), 'Reuniões/a.md', '')).toBe(dir)
    expect(await findSessionDir(join(root, '.audio'), 'Reuniões/renomeada.md', md)).toBe(dir)
    expect(await findSessionDir(join(root, '.audio'), 'Reuniões/outra.md', '# B')).toBeNull()
    expect(await findSessionDir(join(root, 'nada'), 'x.md', md)).toBeNull()
    expect(existsSync(dir)).toBe(true)
  })

  it('mistura as duas trilhas a partir da fala', () => {
    const args = clipArgs(['mic.webm', 'system.webm'], 75)
    expect(args.filter((a) => a === '-ss')).toHaveLength(2)
    expect(args[args.indexOf('-ss') + 1]).toBe('74.50')
    expect(args).toContain('amix=inputs=2:duration=longest:normalize=0')
    expect(clipArgs(['system.webm'], 0)).not.toContain('-filter_complex')
  })
})

describe('novidades', () => {
  it('mostra só as versões depois da vista', () => {
    expect(CHANGELOG[0].version).toBe('0.7.1')
    expect(releasesSince('0.6.0', '0.7.0').map((r) => r.version)).toEqual(['0.7.0'])
    expect(releasesSince('0.3.1', '0.6.0').map((r) => r.version)).toEqual(['0.6.0', '0.5.0', '0.4.0'])
    expect(releasesSince('0.7.0', '0.7.0')).toEqual([])
    for (const r of CHANGELOG) expect(r.notes.pt.length).toBe(r.notes.en.length)
  })
})

describe.skipIf(!canRunFfmpeg())('ouvir o trecho com o ffmpeg', () => {
  it('corta o trecho das duas trilhas em ogg', async () => {
    const { cpSync } = await import('node:fs')
    const { audioClip } = await import('../src/main/playback')
    const dir = mkdtempSync(join(tmpdir(), 'tfb-clip-'))
    cpSync(join(__dirname, 'fixtures', 'tone-gap-tone.webm'), join(dir, 'mic.webm'))
    cpSync(join(__dirname, 'fixtures', 'tone-gap-tone.webm'), join(dir, 'system.webm'))
    const data = await audioClip(dir, 1, 3)
    expect(data.subarray(0, 4).toString()).toBe('OggS')
    expect(data.length).toBeGreaterThan(1000)
  })
})
