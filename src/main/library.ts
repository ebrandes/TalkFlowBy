import { shell } from 'electron'
import { existsSync } from 'node:fs'
import { mkdir, open, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import type { Folders, LibraryNode } from '../shared/types'
import { answerNoteBody, answerTitle, type AnswerNoteInput, type AnswerNoteLabels } from '../shared/answer-note'
import { readTags } from '../shared/tags'
import { mapLimit } from './limit'
import { safeName, uniqueName } from './pipeline/filename'
import { forgetOwnWrite, rememberOwnWrite } from './watcher'

const toPosix = (p: string): string => p.split(sep).join('/')

/** Garante que o caminho pedido pela janela fica dentro da pasta do app. */
export function resolveInside(root: string, rel: string): string {
  const full = resolve(root, rel)
  const back = relative(root, full)
  if (back.startsWith('..') || resolve(back) === back) throw new Error('Path is outside the TalkFlowBy folder.')
  return full
}

export async function ensureRoot(root: string, folders: Folders): Promise<void> {
  await mkdir(join(root, folders.meetings), { recursive: true })
  await mkdir(join(root, folders.notes), { recursive: true })
}

/** Só o começo do arquivo, onde fica o cabeçalho: ler a transcrição inteira de cada nota seria lento. */
async function head(file: string, bytes = 4096): Promise<string> {
  const fh = await open(file, 'r').catch(() => null)
  if (!fh) return ''
  try {
    const buf = Buffer.alloc(bytes)
    const { bytesRead } = await fh.read(buf, 0, bytes, 0)
    return buf.subarray(0, bytesRead).toString('utf8')
  } finally {
    await fh.close()
  }
}

/**
 * Tags já lidas de cada nota, pela data de modificação e tamanho. Montar a lista de novo (a cada
 * nota salva, sincronização ou foco na janela) só abre o arquivo que mudou, não a pasta inteira.
 */
const metaCache = new Map<string, { mtimeMs: number; size: number; tags: string[] }>()

async function fileNode(root: string, full: string, name: string, seen: Set<string>): Promise<LibraryNode | null> {
  const st = await stat(full).catch(() => null)
  if (!st) return null
  seen.add(full)
  let meta = metaCache.get(full)
  if (!meta || meta.mtimeMs !== st.mtimeMs || meta.size !== st.size) {
    meta = { mtimeMs: st.mtimeMs, size: st.size, tags: readTags(await head(full)) }
    metaCache.set(full, meta)
  }
  const tags = meta.tags
  return { kind: 'file', name: name.replace(/\.md$/i, ''), path: toPosix(relative(root, full)), modifiedAt: st.mtimeMs, ...(tags.length ? { tags } : {}) }
}

async function walk(root: string, dir: string, meetings: string, seen: Set<string>): Promise<LibraryNode[]> {
  const entries = (await readdir(dir, { withFileTypes: true }).catch(() => [])).filter((e) => !e.name.startsWith('.'))
  const folders: LibraryNode[] = []
  for (const e of entries.filter((x) => x.isDirectory())) {
    const full = join(dir, e.name)
    folders.push({ kind: 'folder', name: e.name, path: toPosix(relative(root, full)), children: await walk(root, full, meetings, seen) })
  }
  const notes = entries.filter((e) => !e.isDirectory() && e.name.toLowerCase().endsWith('.md'))
  const files = (await mapLimit(notes, 32, (e) => fileNode(root, join(dir, e.name), e.name, seen))).filter((n): n is LibraryNode => n !== null)
  // Pastas de data e reuniões: mais recentes primeiro. Notas: ordem alfabética.
  const inMeetings = toPosix(relative(root, dir)).startsWith(meetings)
  return [...folders, ...files].sort((a, b) =>
    inMeetings ? b.name.localeCompare(a.name, 'pt-BR', { numeric: true }) : a.name.localeCompare(b.name, 'pt-BR')
  )
}

async function buildTree(root: string, folders: Folders): Promise<LibraryNode[]> {
  await ensureRoot(root, folders)
  const seen = new Set<string>()
  const tree = await walk(root, root, folders.meetings, seen)
  for (const key of metaCache.keys()) if (!seen.has(key)) metaCache.delete(key)
  return tree
}

let running: Promise<LibraryNode[]> | null = null
let queued: Promise<LibraryNode[]> | null = null
let queuedArgs: [string, Folders] | null = null

/**
 * Pedidos que chegam enquanto a lista está sendo montada (várias notas mudando juntas numa
 * sincronização) viram uma só leitura depois dessa, com a pasta mais recente pedida.
 */
export function listTree(root: string, folders: Folders): Promise<LibraryNode[]> {
  if (!running) {
    running = buildTree(root, folders).finally(() => (running = null))
    return running
  }
  queuedArgs = [root, folders]
  queued ??= running
    .catch(() => undefined)
    .then(() => {
      const [r, f] = queuedArgs!
      queued = null
      queuedArgs = null
      return listTree(r, f)
    })
  return queued
}

export async function readNote(root: string, rel: string): Promise<string> {
  const content = await readFile(resolveInside(root, rel), 'utf8')
  rememberOwnWrite(rel, content)
  return content
}

export async function writeNote(root: string, rel: string, content: string): Promise<void> {
  const full = resolveInside(root, rel)
  await mkdir(dirname(full), { recursive: true })
  rememberOwnWrite(rel, content)
  await writeFile(full, content, 'utf8')
}

export async function createNote(root: string, notesFolder: string, title: string): Promise<string> {
  const rel = uniqueName(`${notesFolder}/${safeName(title)}.md`, (p) => existsSync(join(root, p)))
  await writeNote(root, rel, `# ${title}\n\n`)
  return rel
}

/** Guarda a resposta da pesquisa inteligente como nota nova em Notas, com links para as notas citadas. */
export async function saveAnswerNote(root: string, notesFolder: string, input: AnswerNoteInput, labels: AnswerNoteLabels): Promise<string> {
  const title = answerTitle(input.question)
  const rel = uniqueName(`${notesFolder}/${safeName(title)}.md`, (p) => existsSync(join(root, p)))
  await writeNote(root, rel, answerNoteBody(rel, title, input, labels))
  return rel
}

/** Renomeia mantendo a pasta; devolve o novo caminho relativo. */
export async function renameNote(root: string, rel: string, newTitle: string): Promise<string> {
  const from = resolveInside(root, rel)
  const folder = toPosix(dirname(rel))
  const target = uniqueName(`${folder}/${safeName(newTitle)}.md`, (p) => p !== rel && existsSync(join(root, p)))
  if (target === rel) return rel
  await rename(from, resolveInside(root, target))
  forgetOwnWrite(rel)
  rememberOwnWrite(target, await readFile(resolveInside(root, target), 'utf8'))
  return target
}

/** Diagramas gerados para a nota ("<nota> - fluxo.svg"), que vão junto para a Lixeira. */
async function attachments(full: string): Promise<string[]> {
  const base = basename(full).replace(/\.md$/i, '')
  try {
    return (await readdir(dirname(full)))
      .filter((f) => f.startsWith(`${base} - `) && f.toLowerCase().endsWith('.svg'))
      .map((f) => join(dirname(full), f))
  } catch {
    return []
  }
}

/** Arquivos que acabaram de ir para a Lixeira, guardados por alguns minutos para o "Desfazer". */
const undoable = new Map<string, { files: { full: string; data: Buffer }[]; rels: string[] }>()
const UNDO_KEEP = 5

/** Vai para a Lixeira do sistema, nunca apaga de vez. Devolve o que foi, para poder desfazer. */
export async function trashNote(root: string, rel: string): Promise<{ full: string; data: Buffer }[]> {
  const full = resolveInside(root, rel)
  const files = [full, ...(await attachments(full))]
  const saved = await Promise.all(files.map(async (f) => ({ full: f, data: await readFile(f) })))
  for (const a of files.slice(1)) await shell.trashItem(a).catch(() => undefined)
  await shell.trashItem(full)
  forgetOwnWrite(rel)
  return saved
}

/** Várias de uma vez; devolve quantas foram para a Lixeira e a chave para desfazer. */
export async function trashNotes(root: string, rels: string[]): Promise<{ count: number; undoId: string | null }> {
  const files: { full: string; data: Buffer }[] = []
  const done: string[] = []
  for (const rel of rels) {
    try {
      files.push(...(await trashNote(root, rel)))
      done.push(rel)
    } catch {
      // Arquivo já sumiu ou está em uso: segue com os outros.
    }
  }
  if (done.length === 0) return { count: 0, undoId: null }
  const undoId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  undoable.set(undoId, { files, rels: done })
  while (undoable.size > UNDO_KEEP) undoable.delete(undoable.keys().next().value!)
  return { count: done.length, undoId }
}

/** Põe de volta o que foi para a Lixeira (a cópia na Lixeira do sistema continua lá). */
export async function undoTrash(undoId: string): Promise<string[]> {
  const entry = undoable.get(undoId)
  if (!entry) return []
  undoable.delete(undoId)
  for (const f of entry.files) {
    await mkdir(dirname(f.full), { recursive: true })
    if (!existsSync(f.full)) await writeFile(f.full, f.data)
  }
  return entry.rels
}

export function revealNote(root: string, rel: string): void {
  shell.showItemInFolder(resolveInside(root, rel))
}
