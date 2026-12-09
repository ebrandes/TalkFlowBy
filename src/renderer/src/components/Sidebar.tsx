import { defaultRangeExtractor, useVirtualizer, type Range } from '@tanstack/react-virtual'
import { ChevronRight, FilePlus2, FileText, ListChecks, Pin, Search, Settings, Sparkles, Square, SquareCheck } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Folders, LibraryNode } from '../../../shared/types'
import { useT } from '../i18n'
import { tagCounts } from '../../../shared/tags'
import { files, guideSpan, meetingGroups, noteItems, type Group, type ListItem } from '../lib/notes'
import { DateBlock } from './Stamp'
import { TagBar } from './TagBar'
import { UpdateBanner } from './UpdateBanner'

export type Tab = 'meetings' | 'notes'

/** Uma linha da lista: o título de um grupo (mês, Hoje…) ou uma nota. */
type Row =
  | { kind: 'head'; key: string; label: string; count: number; open: boolean; toggles: boolean }
  | { kind: 'meeting' | 'note'; key: string; item: ListItem }

/** Quantos meses (os mais recentes) começam abertos; os mais antigos ficam recolhidos. */
const OPEN_MONTHS = 2
const ROW_HEIGHT = { head: 36, meeting: 58, note: 38 }

interface Props {
  tree: LibraryNode[]
  folders: Folders
  tab: Tab
  onTab: (t: Tab) => void
  selected: string | null
  preview: string
  onSelect: (rel: string) => void
  onNewNote: () => void
  onSettings: () => void
  /** Abre a pesquisa inteligente sobre todas as notas. */
  onAsk: () => void
  /** Pede confirmação e manda as notas marcadas para a Lixeira; devolve quando terminar. */
  onTrashMany: (paths: string[]) => Promise<boolean>
  /** Notas fixadas no topo da lista. */
  pinned: string[]
  /** Tag escolhida para filtrar as listas; null mostra tudo. */
  tag: string | null
  onTag: (tag: string | null) => void
}

export function Sidebar(p: Props): React.JSX.Element {
  const t = useT()
  const [query, setQuery] = useState('')
  const [picking, setPicking] = useState(false)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  // Busca também dentro das notas, com um pequeno atraso para não ler os arquivos a cada tecla.
  const [hits, setHits] = useState<Map<string, string>>(new Map())
  useEffect(() => {
    if (query.trim().length < 2) return setHits(new Map())
    let alive = true
    const timer = setTimeout(async () => {
      const found = await window.talkflow.library.search(query)
      if (alive) setHits(new Map(found.map((h) => [h.path, h.snippet])))
    }, 250)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [query, p.tree])
  const inContent = useMemo(() => new Set(hits.keys()), [hits])
  const snippetFor = (item: ListItem): string | undefined =>
    query && !item.title.toLowerCase().includes(query.trim().toLowerCase()) ? hits.get(item.path) : undefined
  const pinnedSet = useMemo(() => new Set(p.pinned), [p.pinned])
  // Fixadas vão para um grupo no topo; as outras seguem por mês.
  // Muda à meia-noite junto com a lista (qualquer atualização da pasta recalcula).
  const now = useMemo(() => new Date(), [p.tree]) // eslint-disable-line react-hooks/exhaustive-deps
  const groups = useMemo(() => {
    const all = meetingGroups(p.tree, query, p.folders, t, inContent, p.tag, now)
    const top = all.flatMap((g) => g.items).filter((i) => pinnedSet.has(i.path))
    const rest = all.map((g) => ({ ...g, items: g.items.filter((i) => !pinnedSet.has(i.path)) })).filter((g) => g.items.length)
    return top.length ? [{ label: t.rail.pinned, items: top }, ...rest] : rest
  }, [p.tree, query, p.folders, t, inContent, pinnedSet, p.tag, now])
  const notes = useMemo(() => {
    const all = noteItems(p.tree, query, p.folders, inContent, p.tag)
    return [...all.filter((i) => pinnedSet.has(i.path)), ...all.filter((i) => !pinnedSet.has(i.path))]
  }, [p.tree, query, p.folders, inContent, pinnedSet, p.tag])
  const tags = useMemo(() => tagCounts(files(p.tree).map((f) => f.tags)), [p.tree])
  // A tag escolhida sumiu de todas as notas: volta a mostrar tudo.
  useEffect(() => {
    if (p.tag && !tags.some((x) => x.tag.toLowerCase() === p.tag!.toLowerCase())) p.onTag(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tags])
  const span = guideSpan(groups, t.months)

  // Meses abertos ou recolhidos. Buscando ou filtrando por tag, tudo que achou fica aberto.
  const [openState, setOpenState] = useState<Record<string, boolean>>({})
  const filtering = Boolean(query.trim() || p.tag)
  const isOpen = useCallback(
    (g: Group, monthIndex: number): boolean =>
      filtering || g.label === t.rail.pinned || g.recent === true || (openState[g.label] ?? monthIndex < OPEN_MONTHS),
    [filtering, openState, t.rail.pinned]
  )
  const toggleGroup = (label: string, open: boolean): void => setOpenState((s) => ({ ...s, [label]: !open }))

  const rows = useMemo<Row[]>(() => {
    if (p.tab === 'notes') return notes.map((item) => ({ kind: 'note', key: item.path, item }))
    const out: Row[] = []
    let months = 0
    for (const g of groups) {
      const monthIndex = g.label === t.rail.pinned || g.recent ? -1 : months++
      const open = isOpen(g, monthIndex)
      out.push({ kind: 'head', key: `head:${g.label}`, label: g.label, count: g.items.length, open, toggles: !filtering && monthIndex >= 0 })
      if (open) for (const item of g.items) out.push({ kind: 'meeting', key: item.path, item })
    }
    return out
  }, [p.tab, notes, groups, isOpen, filtering, t.rail.pinned])
  // Só o que está à vista: "Selecionar todas" não pega reunião de mês recolhido.
  const visible = useMemo(() => rows.flatMap((r) => (r.kind === 'head' ? [] : [r.item])), [rows])

  // Nota aberta num mês recolhido (pela busca, um link, uma reunião nova): o mês abre e a
  // lista rola até ela, também quando a busca é limpa depois.
  const scrollTo = useRef<string | null>(null)
  useEffect(() => {
    if (!p.selected) return
    scrollTo.current = p.selected
    const owner = groups.find((g) => g.items.some((i) => i.path === p.selected))
    if (owner && !openState[owner.label]) setOpenState((s) => ({ ...s, [owner.label]: true }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.selected, filtering])

  // Lista virtual: só as linhas à vista existem na tela, com dez ou dez mil reuniões.
  const listRef = useRef<HTMLElement>(null)
  const heads = useMemo(() => rows.flatMap((r, i) => (r.kind === 'head' ? [i] : [])), [rows])
  const stickyRef = useRef(-1)
  const rangeExtractor = useCallback(
    (range: Range) => {
      // O título do grupo aberto onde a lista está fica preso no topo enquanto rola.
      const head = [...heads].reverse().find((i) => range.startIndex >= i) ?? -1
      const row = rows[head]
      stickyRef.current = row?.kind === 'head' && row.open ? head : -1
      const next = new Set(defaultRangeExtractor(range))
      if (stickyRef.current >= 0) next.add(stickyRef.current)
      return [...next].sort((a, b) => a - b)
    },
    [heads, rows]
  )
  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => listRef.current,
    estimateSize: (i) => ROW_HEIGHT[rows[i].kind],
    getItemKey: (i) => rows[i].key,
    overscan: 10,
    paddingEnd: 24,
    rangeExtractor
  })
  useEffect(() => {
    const target = scrollTo.current
    if (!target) return
    const index = rows.findIndex((r) => r.kind !== 'head' && r.item.path === target)
    if (index < 0) return
    scrollTo.current = null
    virtual.scrollToIndex(index, { align: 'auto' })
  }, [rows, virtual])

  // Trocar de aba ou de busca limpa o que não está mais à vista.
  useEffect(() => {
    const paths = new Set(visible.map((i) => i.path))
    setPicked((prev) => new Set([...prev].filter((x) => paths.has(x))))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.tab, query, p.tree])

  const stopPicking = (): void => {
    setPicking(false)
    setPicked(new Set())
  }
  const toggle = (path: string): void =>
    setPicked((prev) => {
      const next = new Set(prev)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  const choose = (path: string): void => (picking ? toggle(path) : p.onSelect(path))
  const allPicked = visible.length > 0 && visible.every((i) => picked.has(i.path))

  return (
    <aside className={`rail${picking ? ' picking' : ''}`}>
      <div className="rail-head">
        <span className="brand">TalkFlowBy</span>
        <div className="rail-actions">
          <button className="icon-btn" onClick={p.onNewNote} aria-label={t.rail.newNote} title={t.rail.newNote}>
            <FilePlus2 size={18} strokeWidth={1.75} />
          </button>
          <button
            className={`icon-btn${picking ? ' active' : ''}`}
            onClick={() => (picking ? stopPicking() : setPicking(true))}
            aria-label={t.select.start}
            aria-pressed={picking}
            title={t.select.start}
          >
            <ListChecks size={18} strokeWidth={1.75} />
          </button>
          <button className="icon-btn" onClick={p.onSettings} aria-label={t.rail.settings} title={t.rail.settings}>
            <Settings size={18} strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <label className="search">
        <Search size={15} strokeWidth={1.75} aria-hidden />
        <input className="search-input" placeholder={t.rail.search} value={query} onChange={(e) => setQuery(e.target.value)} aria-label={t.rail.search} />
        <button
          type="button"
          className="search-ask"
          onClick={p.onAsk}
          aria-label={t.ask.open}
          title={`${t.ask.open} (${t.ask.shortcut(window.talkflow.platform === 'darwin' ? '⌘' : 'Ctrl')})`}
        >
          <Sparkles size={15} strokeWidth={1.75} />
        </button>
      </label>

      <div className="segmented" role="tablist">
        <button role="tab" aria-selected={p.tab === 'meetings'} onClick={() => p.onTab('meetings')}>
          {t.rail.meetings}
        </button>
        <button role="tab" aria-selected={p.tab === 'notes'} onClick={() => p.onTab('notes')}>
          {t.rail.notes}
        </button>
      </div>

      <TagBar tags={tags} active={p.tag} onTag={p.onTag} />

      {p.tab === 'meetings' && span && (
        <div className="guide" aria-label={t.rail.range}>
          <span>{span[0]}</span>
          <span>{span[1]}</span>
        </div>
      )}

      <nav ref={listRef} className="list virtual" aria-label={p.tab === 'meetings' ? t.rail.meetings : t.rail.notes}>
        <div className="list-inner" style={{ height: virtual.getTotalSize() }}>
          {virtual.getVirtualItems().map((v) => {
            const row = rows[v.index]
            const sticky = stickyRef.current === v.index
            return (
              <div
                key={v.key}
                ref={virtual.measureElement}
                data-index={v.index}
                className={`list-cell${sticky ? ' sticky' : ''}`}
                style={sticky ? undefined : { transform: `translateY(${v.start}px)` }}
              >
                {row.kind === 'head' ? (
                  <GroupHead row={row} onToggle={() => toggleGroup(row.label, row.open)} />
                ) : row.kind === 'meeting' ? (
                  <MeetingRow
                    item={row.item}
                    months={t.months}
                    selected={!picking && row.item.path === p.selected}
                    picked={picking ? picked.has(row.item.path) : undefined}
                    preview={p.preview}
                    snippet={snippetFor(row.item)}
                    onChoose={choose}
                  />
                ) : (
                  <button
                    className={`row note-row${!picking && row.item.path === p.selected ? ' selected' : ''}${picked.has(row.item.path) ? ' picked' : ''}`}
                    onClick={() => choose(row.item.path)}
                    aria-pressed={picking ? picked.has(row.item.path) : undefined}
                  >
                    {picking ? (
                      <PickBox on={picked.has(row.item.path)} />
                    ) : pinnedSet.has(row.item.path) ? (
                      <Pin size={16} strokeWidth={1.75} aria-hidden />
                    ) : (
                      <FileText size={16} strokeWidth={1.75} aria-hidden />
                    )}
                    <span className="row-body">
                      <span className="row-title">{row.item.title}</span>
                      {snippetFor(row.item) && <span className="row-preview">{snippetFor(row.item)}</span>}
                    </span>
                  </button>
                )}
              </div>
            )
          })}
        </div>
        <EmptyList tab={p.tab} query={query} tag={p.tag} empty={rows.length === 0} onNewNote={p.onNewNote} />
      </nav>

      {!picking && <UpdateBanner />}
      {picking && (
        <div className="pick-bar">
          <div className="pick-line">
            <span className="pick-count">{t.select.count(picked.size)}</span>
            <button className="link" onClick={() => setPicked(allPicked ? new Set() : new Set(visible.map((i) => i.path)))}>
              {allPicked ? t.select.none : t.select.all}
            </button>
          </div>
          <div className="pick-line">
            <button className="btn" onClick={stopPicking}>
              {t.select.done}
            </button>
            <button
              className="btn danger"
              disabled={picked.size === 0}
              onClick={async () => {
                if (await p.onTrashMany([...picked])) stopPicking()
              }}
            >
              {t.select.trash}
            </button>
          </div>
        </div>
      )}
    </aside>
  )
}

function GroupHead({ row, onToggle }: { row: Extract<Row, { kind: 'head' }>; onToggle: () => void }): React.JSX.Element {
  const t = useT()
  if (!row.toggles)
    return (
      <h3 className="list-month" aria-label={t.rail.groupCount(row.label, row.count)}>
        <span>{row.label}</span>
        <span className="list-count">{row.count}</span>
      </h3>
    )
  return (
    <h3 className="list-month">
      <button className="list-toggle" aria-expanded={row.open} aria-label={t.rail.groupCount(row.label, row.count)} onClick={onToggle}>
        <ChevronRight size={14} strokeWidth={2} className="list-chevron" aria-hidden />
        <span>{row.label}</span>
        <span className="list-count">{row.count}</span>
      </button>
    </h3>
  )
}

function PickBox({ on }: { on: boolean }): React.JSX.Element {
  return on ? <SquareCheck size={18} strokeWidth={1.75} className="pick-box on" aria-hidden /> : <Square size={18} strokeWidth={1.75} className="pick-box" aria-hidden />
}

interface RowProps {
  item: ListItem
  months: string[]
  selected: boolean
  /** Definido só no modo de seleção. */
  picked?: boolean
  preview: string
  /** Trecho onde a busca achou o texto, quando não foi pelo título. */
  snippet?: string
  onChoose: (rel: string) => void
}

function MeetingRow({ item, months, selected, picked, preview, snippet, onChoose }: RowProps): React.JSX.Element {
  const m = item.meeting
  const picking = picked !== undefined
  return (
    <button
      className={`row meeting-row${selected ? ' selected' : ''}${picked ? ' picked' : ''}`}
      onClick={() => onChoose(item.path)}
      aria-current={selected || undefined}
      aria-pressed={picking ? picked : undefined}
    >
      {picking && <PickBox on={Boolean(picked)} />}
      {m ? <DateBlock month={months[m.month - 1]} day={m.day} selected={selected || Boolean(picked)} /> : <FileText size={16} strokeWidth={1.75} aria-hidden />}
      <span className="row-body">
        <span className="row-title">{item.title}</span>
        {m && <span className="row-meta">{m.time}</span>}
        {snippet ? <span className="row-preview">{snippet}</span> : selected && preview && <span className="row-preview">{preview}</span>}
      </span>
    </button>
  )
}

function EmptyList({ tab, query, tag, empty, onNewNote }: { tab: Tab; query: string; tag: string | null; empty: boolean; onNewNote: () => void }): React.JSX.Element | null {
  const t = useT()
  if (!empty) return null
  if (query) return <p className="list-empty">{t.rail.nothingFound(query)}</p>
  if (tag) return <p className="list-empty">{t.tags.none(tag)}</p>
  if (tab === 'meetings') return <p className="list-empty">{t.rail.emptyMeetings}</p>
  return (
    <p className="list-empty">
      {t.rail.emptyNotes}{' '}
      <button className="link" onClick={onNewNote}>
        {t.rail.createFirst}
      </button>
    </p>
  )
}
