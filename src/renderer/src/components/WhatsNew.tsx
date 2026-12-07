import { Sparkles } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { Release } from '../../../shared/changelog'
import { useT } from '../i18n'

interface Props {
  /** Versões a mostrar, a mais nova primeiro; vazio fecha. */
  releases: Release[]
  lang: 'pt' | 'en'
  onClose: () => void
}

/** "Novidades": o que mudou nas versões novas. Abre depois de atualizar e pelas Configurações. */
export function WhatsNew({ releases, lang, onClose }: Props): React.JSX.Element {
  const t = useT().whatsNew
  const ref = useRef<HTMLDialogElement>(null)
  const open = releases.length > 0

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="confirm whats-new"
      aria-labelledby="whats-new-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <h2 id="whats-new-title">
        <Sparkles size={17} strokeWidth={1.75} aria-hidden />
        {t.title}
      </h2>
      <div className="whats-new-body">
        {releases.map((r) => (
          <section key={r.version}>
            <h3>
              {t.version(r.version)} <span className="hint">{new Date(`${r.date}T12:00:00`).toLocaleDateString(lang === 'pt' ? 'pt-BR' : 'en', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
            </h3>
            <ul>
              {r.notes[lang].map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="confirm-actions">
        <button className="btn primary" autoFocus onClick={onClose}>
          {t.ok}
        </button>
      </div>
    </dialog>
  )
}
