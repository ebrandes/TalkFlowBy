// Vozes lembradas: quando a pessoa dá nome a "Outros 1" numa nota, a impressão da voz
// (o vetor do modelo de voz) fica guardada no computador, e nas próximas reuniões a mesma voz
// já sai com o nome. Nada vai para a internet; o arquivo fica na pasta de dados do app.
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

/** Parecença mínima (cosseno) para dizer que é a mesma pessoa. Abaixo disso fica "Outros". */
export const MATCH_THRESHOLD = 0.6
/** A melhor pessoa precisa ganhar da segunda por esta folga, para não trocar duas vozes parecidas. */
const MATCH_MARGIN = 0.05
/** Impressões guardadas por pessoa (as mais novas ficam). */
const MAX_PRINTS = 8
/** Reuniões cujas vozes ficam guardadas esperando um nome. */
const MAX_NOTES = 300

export interface Person {
  name: string
  prints: number[][]
  updatedAt: string
}

export interface VoiceFile {
  version: 1
  people: Person[]
  /** Por nota: rótulo da voz na transcrição ("Outros 1", ou o nome já dado) → impressão. */
  notes: Record<string, { at: string; voices: Record<string, number[]> }>
}

const empty = (): VoiceFile => ({ version: 1, people: [], notes: {} })

export function cosine(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0
}

const sameName = (a: string, b: string): boolean => a.localeCompare(b, undefined, { sensitivity: 'base' }) === 0

/** Quão parecida a voz é com a pessoa: a melhor das impressões guardadas. */
function score(print: number[], person: Person): number {
  return Math.max(0, ...person.prints.map((p) => cosine(print, p)))
}

/**
 * Dá nome às vozes de uma reunião pelas pessoas lembradas. Cada pessoa vai para uma voz só
 * (a mais parecida); voz sem ninguém parecido o bastante fica de fora.
 */
export function matchVoices(voices: Record<string, number[]>, people: Person[], threshold = MATCH_THRESHOLD): Record<string, string> {
  const pairs: { voice: string; name: string; s: number }[] = []
  for (const [voice, print] of Object.entries(voices)) {
    const scored = people.map((p) => ({ name: p.name, s: score(print, p) })).sort((a, b) => b.s - a.s)
    const [best, second] = scored
    if (!best || best.s < threshold) continue
    if (second && best.s - second.s < MATCH_MARGIN) continue
    for (const c of scored) if (c.s >= threshold) pairs.push({ voice, name: c.name, s: c.s })
  }
  pairs.sort((a, b) => b.s - a.s)
  const out: Record<string, string> = {}
  const taken = new Set<string>()
  for (const p of pairs) {
    if (out[p.voice] || taken.has(p.name.toLowerCase())) continue
    out[p.voice] = p.name
    taken.add(p.name.toLowerCase())
  }
  return out
}

/** Guarda as impressões das vozes de uma nota nova, esperando um nome. */
export function rememberNote(file: VoiceFile, notePath: string, voices: Record<string, number[]>, now = new Date()): VoiceFile {
  if (!Object.keys(voices).length) return file
  const notes = { ...file.notes, [notePath]: { at: now.toISOString(), voices } }
  const keep = Object.entries(notes)
    .sort((a, b) => b[1].at.localeCompare(a[1].at))
    .slice(0, MAX_NOTES)
  return { ...file, notes: Object.fromEntries(keep) }
}

/**
 * A pessoa deu nomes às vozes da nota ({ "Outros 1": "Ana" }): cada impressão vai para a pessoa,
 * que passa a ser reconhecida nas próximas reuniões. O rótulo da nota passa a ser o nome.
 */
export function learnNames(file: VoiceFile, notePath: string, names: Record<string, string>, now = new Date()): VoiceFile {
  const note = file.notes[notePath]
  if (!note) return file
  const people = file.people.map((p) => ({ ...p, prints: [...p.prints] }))
  const voices = { ...note.voices }
  for (const [label, rawName] of Object.entries(names)) {
    const name = rawName.trim()
    const print = voices[label]
    if (!name || !print) continue
    let person = people.find((p) => sameName(p.name, name))
    if (!person) {
      person = { name, prints: [], updatedAt: now.toISOString() }
      people.push(person)
    }
    if (!person.prints.some((p) => cosine(p, print) > 0.999)) person.prints = [...person.prints, print].slice(-MAX_PRINTS)
    person.updatedAt = now.toISOString()
    delete voices[label]
    voices[name] = print
  }
  return { ...file, people, notes: { ...file.notes, [notePath]: { ...note, voices } } }
}

export function forgetPerson(file: VoiceFile, name: string): VoiceFile {
  return { ...file, people: file.people.filter((p) => !sameName(p.name, name)) }
}

export function renameNotePath(file: VoiceFile, from: string, to: string): VoiceFile {
  if (!file.notes[from] || from === to) return file
  const { [from]: note, ...rest } = file.notes
  return { ...file, notes: { ...rest, [to]: note } }
}

/** Guarda em `voices.json`, na pasta de dados do app. Grava num arquivo ao lado e troca, para nunca ficar pela metade. */
export class VoiceStore {
  private cache: VoiceFile | null = null
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private file: string) {}

  async read(): Promise<VoiceFile> {
    if (this.cache) return this.cache
    try {
      const data = existsSync(this.file) ? (JSON.parse(await readFile(this.file, 'utf8')) as VoiceFile) : empty()
      this.cache = data?.version === 1 && Array.isArray(data.people) && data.notes ? data : empty()
    } catch {
      this.cache = empty()
    }
    return this.cache
  }

  /** Muda e salva, uma mudança de cada vez. */
  update(fn: (f: VoiceFile) => VoiceFile): Promise<VoiceFile> {
    const next = this.queue.then(async () => {
      const changed = fn(await this.read())
      this.cache = changed
      await mkdir(dirname(this.file), { recursive: true })
      await writeFile(`${this.file}.tmp`, JSON.stringify(changed))
      await rename(`${this.file}.tmp`, this.file)
      return changed
    })
    this.queue = next.catch(() => undefined)
    return next
  }

  async people(): Promise<{ name: string; updatedAt: string; samples: number }[]> {
    return (await this.read()).people.map((p) => ({ name: p.name, updatedAt: p.updatedAt, samples: p.prints.length })).sort((a, b) => a.name.localeCompare(b.name))
  }
}
