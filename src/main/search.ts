import { readdir, readFile, stat } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { mapLimit } from './limit'

export interface SearchHit {
  path: string
  snippet: string
}

const MAX_HITS = 200
const CONTEXT = 60
/**
 * Quanto texto a busca guarda na memória (em caracteres, cerca de 1 byte cada). Dá para alguns
 * anos de reuniões diárias; passando disso, as notas que não cabem são lidas do disco a cada busca.
 */
const CACHE_BUDGET = 160_000_000

/** Pontuação tipográfica que vira a comum: o texto continua com 1 byte por letra na memória. */
const PUNCT: Record<string, string> = { '—': '-', '–': '-', '“': '"', '”': '"', '‘': "'", '’': "'", '…': '.' }
const folded = new Map<string, string>()

function foldChar(ch: string): string {
  let out = folded.get(ch)
  if (out === undefined) {
    const bare = ch.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    const lower = ch.toLowerCase()
    out = PUNCT[ch] ?? (bare.length === 1 ? bare : lower.length === 1 ? lower : ch)
    folded.set(ch, out)
  }
  return out
}

/**
 * Sem acento e em minúsculas: "Reunião" acha "reuniao". Cada letra vira exatamente uma letra,
 * então a posição achada no texto dobrado é a mesma no texto original. Passa por foldChar tudo
 * que não é ASCII visível minúsculo: maiúsculas, acentos, símbolos e controles.
 */
export function fold(text: string): string {
  return text.normalize('NFC').replace(/[^ -@[-~]/g, foldChar)
}

/** Texto da nota pronto para busca: sem cabeçalho nem marcação, numa linha, e a versão sem acento. */
export interface Prepared {
  plain: string
  folded: string
}

function plainText(text: string): string {
  return text
    .normalize('NFC')
    .replace(/^---[\s\S]*?---\s*/, '')
    .replace(/[#>*_`\\[\]]/g, '')
    .replace(/\s+/g, ' ')
}

export function prepare(text: string): Prepared {
  const plain = plainText(text)
  return { plain, folded: fold(plain) }
}

function snippetAt(plain: string, at: number, length: number): string {
  const start = Math.max(0, at - CONTEXT)
  const end = Math.min(plain.length, at + length + CONTEXT)
  return `${start > 0 ? '…' : ''}${plain.slice(start, end).trim()}${end < plain.length ? '…' : ''}`
}

/** Trecho em volta da primeira ocorrência, numa linha só, sem marcação de markdown. */
export function snippetAround(text: string, query: string): string | null {
  const p = prepare(text)
  const q = fold(query)
  const at = p.folded.indexOf(q)
  return at < 0 ? null : snippetAt(p.plain, at, q.length)
}

export async function mdFiles(dir: string): Promise<string[]> {
  const out: string[] = []
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
  const nested = await Promise.all(
    entries
      .filter((e) => !e.name.startsWith('.'))
      .map(async (e) => {
        const full = join(dir, e.name)
        if (e.isDirectory()) return mdFiles(full)
        return e.name.toLowerCase().endsWith('.md') ? [full] : []
      })
  )
  for (const n of nested) out.push(...n)
  return out.sort()
}

/**
 * Notas já lidas, pela data de modificação: a busca só relê o que mudou desde a última vez,
 * em vez de abrir todos os arquivos a cada tecla. Guarda só o texto dobrado (uma cópia); o
 * trecho mostrado na lista é tirado do arquivo, e só para as notas encontradas.
 */
const cache = new Map<string, { mtimeMs: number; size: number; folded: string }>()
let cachedChars = 0
/** Leituras em andamento, para duas buscas seguidas não abrirem o mesmo arquivo duas vezes. */
const reading = new Map<string, Promise<string | null>>()

function forget(file: string): void {
  const old = cache.get(file)
  if (old) cachedChars -= old.folded.length
  cache.delete(file)
}

async function readFolded(file: string): Promise<string | null> {
  try {
    const st = await stat(file)
    const hit = cache.get(file)
    if (hit && hit.mtimeMs === st.mtimeMs && hit.size === st.size) return hit.folded
    const text = fold(plainText(await readFile(file, 'utf8')))
    forget(file)
    if (cachedChars + text.length <= CACHE_BUDGET) {
      cache.set(file, { mtimeMs: st.mtimeMs, size: st.size, folded: text })
      cachedChars += text.length
    }
    return text
  } catch {
    forget(file)
    return null
  }
}

function foldedNote(file: string): Promise<string | null> {
  let p = reading.get(file)
  if (!p) {
    p = readFolded(file).finally(() => reading.delete(file))
    reading.set(file, p)
  }
  return p
}

/** Notas mais novas primeiro: com muitos resultados, as recentes não ficam de fora do limite. */
async function notesNewestFirst(root: string): Promise<string[]> {
  const files = (await mdFiles(root)).reverse()
  const alive = new Set(files)
  for (const key of [...cache.keys()]) if (key.startsWith(root) && !alive.has(key)) forget(key)
  return files
}

/** Procura o texto dentro de todas as notas da pasta (reuniões e notas soltas). */
export async function searchNotes(root: string, query: string): Promise<SearchHit[]> {
  const q = fold(query.trim())
  if (q.length < 2) return []
  const files = await notesNewestFirst(root)
  const found: { file: string; at: number }[] = []
  await mapLimit(files, 32, async (file) => {
    const text = await foldedNote(file)
    const at = text ? text.indexOf(q) : -1
    if (at >= 0) found.push({ file, at })
  })
  // A ordem de chegada varia com o disco: volta para a ordem das notas antes de cortar.
  const order = new Map(files.map((f, i) => [f, i]))
  const top = found.sort((a, b) => order.get(a.file)! - order.get(b.file)!).slice(0, MAX_HITS)
  const hits = await mapLimit(top, 16, async ({ file, at }) => {
    const plain = plainText(await readFile(file, 'utf8').catch(() => ''))
    // O arquivo mudou entre a busca e a leitura: procura de novo nele.
    const pos = fold(plain.slice(at, at + q.length)) === q ? at : fold(plain).indexOf(q)
    return pos < 0 ? null : { path: relative(root, file).split(sep).join('/'), snippet: snippetAt(plain, pos, q.length) }
  })
  return hits.filter((h): h is SearchHit => h !== null)
}

/** Lê todas as notas uma vez em segundo plano, para a primeira busca já sair rápida. */
export async function warmSearch(root: string): Promise<void> {
  await mapLimit(await notesNewestFirst(root), 4, foldedNote)
}
