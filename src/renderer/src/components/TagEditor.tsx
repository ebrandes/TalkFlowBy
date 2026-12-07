import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { cleanTag, hasTag } from '../../../shared/tags'
import { useT } from '../i18n'

interface Props {
  tags: string[]
  /** Tags já usadas em outras notas, para sugerir enquanto digita. */
  known: string[]
  onChange: (tags: string[]) => void
}

/** Tags da nota (projeto, cliente…): chips com ×, e um campo para adicionar. */
export function TagEditor({ tags, known, onChange }: Props): React.JSX.Element {
  const t = useT().tags
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const suggestions = known.filter((k) => !hasTag(tags, k))

  const add = (): void => {
    const tag = cleanTag(text)
    setText('')
    setAdding(false)
    if (tag && !hasTag(tags, tag)) onChange([...tags, known.find((k) => k.toLowerCase() === tag.toLowerCase()) ?? tag])
  }

  return (
    <div className="doc-tags" role="group" aria-label={t.label}>
      {tags.map((tag) => (
        <span key={tag} className="tag-chip on static">
          {tag}
          <button className="tag-remove" aria-label={t.remove(tag)} title={t.remove(tag)} onClick={() => onChange(tags.filter((x) => x !== tag))}>
            <X size={12} strokeWidth={2} />
          </button>
        </span>
      ))}
      {adding ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <input
            className="tag-input"
            autoFocus
            list="tfb-known-tags"
            value={text}
            placeholder={t.placeholder}
            aria-label={t.add}
            onChange={(e) => setText(e.target.value)}
            onBlur={add}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setText('')
                setAdding(false)
              }
            }}
          />
          <datalist id="tfb-known-tags">
            {suggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </form>
      ) : (
        <button className="tag-add" onClick={() => setAdding(true)} title={t.addHint}>
          <Plus size={12} strokeWidth={2} aria-hidden />
          {tags.length ? t.add : t.addFirst}
        </button>
      )}
    </div>
  )
}
