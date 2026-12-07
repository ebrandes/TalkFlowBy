import { FileCode2, FolderOpen, Pin, PinOff, Play, RefreshCw, Sparkles, Trash2, UserPen, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n'
import { noteFromLink } from '../lib/answer'
import { joinFrontmatter, parseMeetingName, splitFrontmatter, summaryPreview } from '../lib/notes'
import { dropPending, flush, scheduleSave } from '../lib/saver'
import { ConfirmDialog } from './ConfirmDialog'
import { NameDialog } from './NameDialog'
import { othersLabels, renameSpeakers, speakerLabels } from '../../../shared/speakers'
import { readTags, writeTags } from '../../../shared/tags'
import type { Settings } from '../../../shared/types'
import { Editor } from './Editor'
import { FindBar } from './FindBar'
import { ShareMenu } from './ShareMenu'
import { Stamp } from './Stamp'
import { TagEditor } from './TagEditor'

/** Texto em negrito do começo de uma fala: "00:12 · Outros 2:". */
const LINE = /^(\d{1,2}:\d{2}(?::\d{2})?) · (.+):$/

/** "1:02:03" ou "02:03" → segundos. */
export function clockToSec(clock: string): number {
  return clock.split(':').reduce((acc, part) => acc * 60 + Number(part), 0)
}

interface Props {
  path: string
  /** Recebe a chave para desfazer a ida para a Lixeira. */
  onDeleted: (undoId: string | null) => void
  pinned: boolean
  onPinned: (s: Settings) => void
  onPreview: (text: string) => void
  onToast: (message: string, action?: { label: string; run: () => void }) => void
  /** Abre a pesquisa inteligente sobre esta nota. */
  onAsk: () => void
  /** Abre outra nota (link para um .md dentro da pasta). */
  onOpenNote: (path: string) => void
  /** Tags já usadas nas notas, para sugerir. */
  knownTags: string[]
  /** As tags desta nota mudaram e já foram salvas: atualiza as listas. */
  onTagsChanged: () => void
}

/** Abre uma nota: carimbo (se for reunião) e o editor com salvamento automático. */
export function NoteView({ path, onDeleted, onPreview, onToast, pinned, onPinned, onAsk, onOpenNote, knownTags, onTagsChanged }: Props): React.JSX.Element {
  const t = useT()
  const [loaded, setLoaded] = useState<{ path: string; front: string; body: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [body, setBody] = useState('')
  const [confirming, setConfirming] = useState(false)
  /** Muda quando o conteúdo vem de fora do editor (resumo novo, edição em outro app); recria o editor. */
  const [revision, setRevision] = useState(0)
  const [summarizing, setSummarizing] = useState(false)
  const [naming, setNaming] = useState(false)
  const [finding, setFinding] = useState(false)
  const editorBox = useRef<HTMLDivElement>(null)
  /** Rótulos desta nota cuja voz está guardada (inclui nomes que o app deu sozinho). */
  const [knownVoices, setKnownVoices] = useState<string[]>([])
  /** Fala sob o mouse, com o botão de ouvir. */
  const [hover, setHover] = useState<{ top: number; sec: number; label: string } | null>(null)
  const [player, setPlayer] = useState<{ url: string; label: string } | null>(null)
  const [loadingClip, setLoadingClip] = useState(false)
  const markdownRef = useRef('')

  const name = path.split('/').pop()!.replace(/\.md$/i, '')
  const meeting = parseMeetingName(name)

  useEffect(() => {
    void window.talkflow.voices.labels(path).then(setKnownVoices)
    setHover(null)
    setPlayer(null)
  }, [path])

  // Solta o áudio do trecho anterior.
  useEffect(() => () => void (player && URL.revokeObjectURL(player.url)), [player])

  /** Mostra o botão de ouvir ao passar o mouse numa fala ("**00:12 · Outros 2:** …"). */
  const onHover = (e: React.MouseEvent): void => {
    const box = editorBox.current
    const p = (e.target as HTMLElement).closest('p')
    const strong = p?.firstElementChild
    const m = strong?.tagName === 'STRONG' && p?.firstChild === strong ? strong.textContent?.match(LINE) : null
    if (!box || !p || !m) return
    const top = p.getBoundingClientRect().top - box.getBoundingClientRect().top
    if (hover?.top !== top) setHover({ top, sec: clockToSec(m[1]), label: `${m[1]} · ${m[2]}` })
  }

  const play = async (sec: number, label: string): Promise<void> => {
    setLoadingClip(true)
    const res = await window.talkflow.audio.clip(path, sec)
    setLoadingClip(false)
    if (!res.ok) return onToast(res.reason === 'gone' ? t.play.gone : t.play.failed)
    setPlayer({ url: URL.createObjectURL(new Blob([res.data as BlobPart], { type: 'audio/ogg' })), label })
  }

  useEffect(() => {
    let alive = true
    setError(null)
    window.talkflow.library
      .read(path)
      .then((md) => {
        if (!alive) return
        const { front, body } = splitFrontmatter(md)
        setLoaded({ path, front, body })
        setBody(body)
        onPreview(summaryPreview(body))
      })
      .catch(() => alive && setError(t.note.openError))
    return () => {
      alive = false
      void flush()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path])

  const replaceContent = (md: string): void => {
    const { front, body } = splitFrontmatter(md)
    setLoaded({ path, front, body })
    setBody(body)
    setRevision((r) => r + 1)
    onPreview(summaryPreview(body))
  }

  // Editada no Obsidian, no Explorer ou pela sincronização: mostra a versão do disco.
  useEffect(
    () =>
      window.talkflow.library.onNoteChangedOutside((p) => {
        if (p.path !== path) return
        dropPending(path)
        void window.talkflow.library.read(path).then((md) => {
          replaceContent(md)
          if (!p.quiet) onToast(t.note.changedOutside)
        })
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [path]
  )

  const renameSpeaker = (names: Record<string, string>): void => {
    setNaming(false)
    if (!loaded) return
    const next = renameSpeakers(body, names)
    if (next === body) return
    const md = joinFrontmatter(loaded.front, next)
    scheduleSave(path, md)
    replaceContent(md)
    // A voz de quem ganhou nome fica guardada para as próximas reuniões.
    void window.talkflow.voices.learn(path, names).then(() => window.talkflow.voices.labels(path).then(setKnownVoices))
  }

  const setTags = (next: string[]): void => {
    if (!loaded) return
    const md = writeTags(joinFrontmatter(loaded.front, body), next)
    const { front } = splitFrontmatter(md)
    setLoaded({ ...loaded, front })
    scheduleSave(path, md)
    void flush().then(onTagsChanged)
  }

  const resummarize = async (): Promise<void> => {
    setSummarizing(true)
    await flush()
    const res = await window.talkflow.library.resummarize(path)
    setSummarizing(false)
    if (res.ok) {
      replaceContent(res.markdown)
      onToast(t.note.resummarized)
    } else onToast(res.error)
  }

  const copyMarkdown = async (): Promise<void> => {
    if (!markdownRef.current) return
    await navigator.clipboard.writeText(markdownRef.current)
    onToast(t.note.copiedMarkdown)
  }

  // Atalhos da nota: Ctrl+F / ⌘F abre a busca; Ctrl+Shift+C / ⌘⇧C copia o Markdown inteiro.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const mod = window.talkflow.platform === 'darwin' ? e.metaKey : e.ctrlKey
      if (!mod || e.altKey) return
      const key = e.key.toLowerCase()
      if (key === 'f' && !e.shiftKey) {
        e.preventDefault()
        setFinding(true)
        window.dispatchEvent(new Event('tfb-find-focus'))
      } else if (key === 'c' && e.shiftKey) {
        e.preventDefault()
        void copyMarkdown()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (error) {
    return (
      <div className="doc">
        <p className="doc-error">{error}</p>
      </div>
    )
  }
  if (!loaded || loaded.path !== path) return <div className="doc" aria-busy />

  const meta = splitFrontmatter(`${loaded.front}\n`).meta
  const noSummary = loaded.body.includes('O resumo não foi gerado') || loaded.body.includes('The summary was not generated')
  const fullMarkdown = joinFrontmatter(loaded.front, body)
  const others = othersLabels(body)
  const voices = [...others, ...speakerLabels(body).filter((l) => !others.includes(l) && knownVoices.includes(l))]
  markdownRef.current = fullMarkdown
  const onChange = (markdown: string): void => {
    setBody(markdown)
    scheduleSave(loaded.path, joinFrontmatter(loaded.front, markdown))
  }

  return (
    <div className="doc">
      <div className="doc-col">
        {finding && <FindBar root={editorBox} onClose={() => setFinding(false)} />}
        <div className="doc-head">
          {meeting ? (
            <Stamp
              parts={[`${meeting.day} ${t.months[meeting.month - 1]} ${meeting.year}`, meeting.time, meta.duracao, meta.origem]}
              state={noSummary ? t.note.noSummary : t.note.summarized}
            />
          ) : (
            <span />
          )}
          <div className="doc-tools">
            {meeting && (
              <button
                className={`icon-btn${noSummary ? ' attention' : ''}`}
                title={summarizing ? t.note.resummarizing : t.note.resummarize}
                aria-label={summarizing ? t.note.resummarizing : t.note.resummarize}
                aria-busy={summarizing}
                disabled={summarizing}
                onClick={() => void resummarize()}
              >
                <RefreshCw size={17} strokeWidth={1.75} className={summarizing ? 'spin' : undefined} />
              </button>
            )}
            {meeting && voices.length > 0 && (
              <button className="icon-btn" title={t.note.renameSpeaker} aria-label={t.note.renameSpeaker} onClick={() => setNaming(true)}>
                <UserPen size={17} strokeWidth={1.75} />
              </button>
            )}
            <button
              className={`icon-btn${pinned ? ' active' : ''}`}
              title={pinned ? t.note.unpin : t.note.pin}
              aria-label={pinned ? t.note.unpin : t.note.pin}
              aria-pressed={pinned}
              onClick={() => void window.talkflow.library.setPinned(path, !pinned).then(onPinned)}
            >
              {pinned ? <PinOff size={17} strokeWidth={1.75} /> : <Pin size={17} strokeWidth={1.75} />}
            </button>
            <button className="icon-btn" title={t.note.copyMarkdown} aria-label={t.note.copyMarkdown} onClick={() => void copyMarkdown()}>
              <FileCode2 size={17} strokeWidth={1.75} />
            </button>
            <button
              className="icon-btn"
              title={`${t.ask.openNote} (${t.ask.shortcut(window.talkflow.platform === 'darwin' ? '⌘' : 'Ctrl')})`}
              aria-label={t.ask.openNote}
              onClick={onAsk}
            >
              <Sparkles size={17} strokeWidth={1.75} />
            </button>
            <ShareMenu markdown={fullMarkdown} body={body} onToast={onToast} />
            <button
              className="icon-btn"
              title={t.note.reveal}
              aria-label={t.note.reveal}
              onClick={() => void window.talkflow.library.reveal(path)}
            >
              <FolderOpen size={17} strokeWidth={1.75} />
            </button>
            <button
              className="icon-btn"
              title={t.note.trash}
              aria-label={t.note.trash}
              onClick={() => setConfirming(true)}
            >
              <Trash2 size={17} strokeWidth={1.75} />
            </button>
          </div>
        </div>
        <TagEditor tags={readTags(loaded.front)} known={knownTags} onChange={setTags} />
        <div
          ref={editorBox}
          className="editor-box"
          onMouseMove={meeting ? onHover : undefined}
          onMouseLeave={(e) => {
            if (!(e.relatedTarget as HTMLElement | null)?.closest?.('.line-play')) setHover(null)
          }}
          onClickCapture={(e) => {
            // Link para outra nota (como os da resposta salva) abre a nota no app.
            const a = (e.target as HTMLElement).closest('a')
            const target = a && noteFromLink(path, a.getAttribute('href') ?? '')
            if (!target) return
            e.preventDefault()
            e.stopPropagation()
            void flush().then(() => onOpenNote(target))
          }}
        >
          <Editor key={revision} docKey={path} value={loaded.body} onChange={onChange} />
          {hover && (
            <button
              className="line-play"
              style={{ top: hover.top }}
              title={t.play.line(hover.label)}
              aria-label={t.play.line(hover.label)}
              disabled={loadingClip}
              onClick={() => void play(hover.sec, hover.label)}
            >
              <Play size={13} strokeWidth={2} />
            </button>
          )}
        </div>
        {player && (
          <div className="player" role="region" aria-label={t.play.player}>
            <span className="player-label">{player.label}</span>
            <audio key={player.url} src={player.url} controls autoPlay />
            <button className="icon-btn" aria-label={t.play.close} title={t.play.close} onClick={() => setPlayer(null)}>
              <X size={16} strokeWidth={1.75} />
            </button>
          </div>
        )}
        <ConfirmDialog
          open={confirming}
          title={t.confirm.trashOne}
          detail={meeting?.subject ?? name}
          onCancel={() => setConfirming(false)}
          onConfirm={async () => {
            setConfirming(false)
            await flush()
            onDeleted(await window.talkflow.library.trash(path))
          }}
        />
        <NameDialog
          open={naming}
          title={voices.length > 1 ? t.note.renameVoicesTitle : t.note.renameSpeakerTitle}
          hint={voices.length > others.length ? t.note.renameVoicesFixHint : voices.length > 1 ? t.note.renameVoicesHint : t.note.renameSpeakerHint}
          fields={voices}
          placeholder={t.note.renameSpeakerPlaceholder}
          apply={t.note.renameSpeakerApply}
          onApply={renameSpeaker}
          onCancel={() => setNaming(false)}
        />
      </div>
    </div>
  )
}
