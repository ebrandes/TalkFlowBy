/**
 * Tags das notas, guardadas no cabeçalho YAML como `tags: [cliente-x, p1]`, o mesmo formato
 * que o Obsidian entende. Notas antigas sem tags continuam iguais; só a linha `tags` muda.
 */

const FRONT = /^---\r?\n([\s\S]*?)\r?\n?---(\r?\n|$)/

/** "  Cliente X " → "Cliente-X"; tira o que quebraria o YAML ou a lista. */
export function cleanTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .replace(/\s+/g, '-')
    .replace(/[,[\]{}"'`:#|>&*!%@\\]/g, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)
}

const same = (a: string, b: string): boolean => a.localeCompare(b, undefined, { sensitivity: 'base' }) === 0

/** Sem repetir (maiúsculas e minúsculas contam como a mesma tag), na ordem em que vieram. */
export function uniqueTags(tags: string[]): string[] {
  const out: string[] = []
  for (const t of tags.map(cleanTag)) if (t && !out.some((o) => same(o, t))) out.push(t)
  return out
}

const unquote = (s: string): string => s.trim().replace(/^["']|["']$/g, '')

/** Lê as tags do cabeçalho: `tags: [a, b]`, `tags: a, b` ou a lista em linhas (`  - a`). */
export function readTags(markdown: string): string[] {
  const m = markdown.match(FRONT)
  if (!m) return []
  const lines = m[1].split(/\r?\n/)
  const i = lines.findIndex((l) => /^tags\s*:/i.test(l))
  if (i < 0) return []
  const value = lines[i].replace(/^tags\s*:/i, '').trim()
  if (value.startsWith('[')) return uniqueTags(value.replace(/^\[|\]$/g, '').split(',').map(unquote))
  if (value) return uniqueTags(value.split(',').map(unquote))
  const items: string[] = []
  for (const l of lines.slice(i + 1)) {
    const item = l.match(/^\s+-\s*(.*)$/)
    if (!item) break
    items.push(unquote(item[1]))
  }
  return uniqueTags(items)
}

/** Troca as tags do cabeçalho (cria o cabeçalho se a nota não tem). O corpo não muda. */
export function writeTags(markdown: string, tags: string[]): string {
  const list = uniqueTags(tags)
  const line = `tags: [${list.join(', ')}]`
  const m = markdown.match(FRONT)
  if (!m) return list.length ? `---\n${line}\n---\n\n${markdown.replace(/^\n+/, '')}` : markdown
  const nl = m[0].includes('\r\n') ? '\r\n' : '\n'
  const lines = m[1].split(/\r?\n/)
  const i = lines.findIndex((l) => /^tags\s*:/i.test(l))
  if (i >= 0) {
    let end = i + 1
    if (!lines[i].replace(/^tags\s*:/i, '').trim()) while (end < lines.length && /^\s+-/.test(lines[end])) end++
    lines.splice(i, end - i, ...(list.length ? [line] : []))
  } else if (list.length) lines.push(line)
  const rest = markdown.slice(m[0].length)
  // Cabeçalho que só tinha as tags some junto com elas.
  if (lines.every((l) => !l.trim())) return rest.replace(/^\r?\n/, '')
  return `---${nl}${lines.join(nl)}${nl}---${m[2] || nl}${rest}`
}

/** A nota tem a tag (sem diferenciar maiúsculas)? */
export function hasTag(tags: string[] | undefined, tag: string): boolean {
  return (tags ?? []).some((t) => same(t, tag))
}

/** Todas as tags usadas, das mais usadas para as menos, com a grafia mais comum. */
export function tagCounts(lists: (string[] | undefined)[]): { tag: string; count: number }[] {
  const by = new Map<string, { tag: string; count: number }>()
  for (const list of lists)
    for (const t of list ?? []) {
      const key = t.toLocaleLowerCase()
      const cur = by.get(key)
      if (cur) cur.count++
      else by.set(key, { tag: t, count: 1 })
    }
  return [...by.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
}
