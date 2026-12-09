import { Tag } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { useT } from '../i18n'

/** A partir de quantas tags a lista aberta ganha um campo para procurar. */
const FIND_FROM = 12

const bare = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

interface Props {
  /** Da mais usada para a menos usada. */
  tags: { tag: string; count: number }[]
  active: string | null
  onTag: (tag: string | null) => void
}

/** Filtro por tag: as mais usadas numa linha e as outras num painel que abre ali mesmo. */
export function TagBar({ tags, active, onTag }: Props): React.JSX.Element | null {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [find, setFind] = useState('')
  // Fechada, a barra mostra numa linha só as mais usadas que cabem inteiras; o "+N" conta o resto.
  const listRef = useRef<HTMLDivElement>(null)
  const [fits, setFits] = useState(tags.length)
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list || open) return
    const count = (): void => {
      const chips = [...list.children] as HTMLElement[]
      const top = chips[0]?.offsetTop ?? 0
      setFits(chips.filter((c) => c.offsetTop === top).length)
    }
    count()
    const watch = new ResizeObserver(count)
    watch.observe(list)
    return () => watch.disconnect()
  }, [open, tags, active])
  if (tags.length === 0) return null

  const isOn = (tag: string): boolean => active?.toLowerCase() === tag.toLowerCase()
  const rest = tags.length - fits
  const close = (): void => {
    setOpen(false)
    setFind('')
  }
  let shown = tags
  if (open && find) shown = tags.filter((x) => bare(x.tag).includes(bare(find)))
  // A tag escolhida no painel vem primeiro, para continuar à vista depois que ele fecha.
  else if (!open && active) shown = [...tags.filter((x) => isOn(x.tag)), ...tags.filter((x) => !isOn(x.tag))]

  return (
    <div className={`tag-bar${open ? ' open' : ''}`} role="group" aria-label={t.tags.filter}>
      <Tag size={14} strokeWidth={1.75} aria-hidden />
      {open && tags.length >= FIND_FROM && (
        <input
          className="tag-find"
          autoFocus
          value={find}
          placeholder={t.tags.find}
          aria-label={t.tags.find}
          onChange={(e) => setFind(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && close()}
        />
      )}
      <div className="tag-list" ref={listRef}>
        {shown.map(({ tag, count }) => {
          const on = isOn(tag)
          return (
            <button
              key={tag}
              className={`tag-chip${on ? ' on' : ''}`}
              aria-pressed={on}
              title={t.tags.count(count)}
              onClick={() => {
                onTag(on ? null : tag)
                close()
              }}
            >
              {tag}
              {open && <span className="tag-count">{count}</span>}
            </button>
          )
        })}
        {open && shown.length === 0 && <span className="tag-empty">{t.tags.noMatch}</span>}
      </div>
      {rest > 0 && (
        <button
          className="tag-chip tag-more"
          aria-expanded={open}
          title={open ? undefined : t.tags.showAll}
          onClick={() => (open ? close() : setOpen(true))}
        >
          {open ? t.tags.less : t.tags.more(rest)}
        </button>
      )}
    </div>
  )
}
