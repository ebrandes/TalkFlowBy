import { AudioLines, FilePlus2, ListChecks, Mic } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { dict } from '../../shared/i18n'
import { tagCounts } from '../../shared/tags'
import { CHANGELOG, releasesSince, type Release } from '../../shared/changelog'
import type { TranscriptionQuality } from '../../shared/models'
import type { Folders, ModelStatus } from '../../shared/types'
import { AskDialog, type AskScope } from './components/AskDialog'
import { ConfirmDialog } from './components/ConfirmDialog'
import { Crumbs } from './components/Crumbs'
import { FailedRecordings } from './components/FailedRecordings'
import { NoteView } from './components/NoteView'
import { SettingsView } from './components/Settings'
import { SetupCard } from './components/Setup'
import { Sidebar, type Tab } from './components/Sidebar'
import { TopBar } from './components/TopBar'
import { WhatsNew } from './components/WhatsNew'
import { useApp } from './hooks/useApp'
import { useRecording } from './hooks/useRecording'
import { guessLang, I18nProvider, useT } from './i18n'
import { files } from './lib/notes'

export function App(): React.JSX.Element {
  const app = useApp()
  const lang = app.settings?.uiLanguage ?? guessLang()
  return (
    <I18nProvider lang={lang}>
      <Shell app={app} folders={app.settings?.folders ?? dict(lang).folders} />
    </I18nProvider>
  )
}

function Shell({ app, folders }: { app: ReturnType<typeof useApp>; folders: Folders }): React.JSX.Element {
  const t = useT()
  const rec = useRecording(t.recorder, app.settings?.silenceStopMinutes ?? 5, app.settings?.announceRecording ?? true, app.settings?.uiLanguage ?? 'pt')
  const [tab, setTab] = useState<Tab>('meetings')
  const [showSettings, setShowSettings] = useState(false)
  const [preview, setPreview] = useState('')
  const [toast, setToast] = useState<Toast | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [pendingTrash, setPendingTrash] = useState<{ paths: string[]; done: (ok: boolean) => void } | null>(null)
  const [asking, setAsking] = useState(false)
  const [askScope, setAskScope] = useState<AskScope>('note')
  const [tag, setTag] = useState<string | null>(null)
  const [whatsNew, setWhatsNew] = useState<Release[]>([])
  const version = useRef<string | null>(null)
  const settingsLoaded = Boolean(app.settings)

  // Depois de atualizar, mostra uma vez o que mudou. Instalação nova só guarda a versão.
  useEffect(() => {
    if (!settingsLoaded || version.current) return
    void window.talkflow.appVersion().then(async (v) => {
      version.current = v
      const seen = app.settings?.lastSeenVersion
      if (seen === v) return
      const fresh = seen ? releasesSince(seen, v) : []
      if (fresh.length) setWhatsNew(fresh)
      else app.setSettings(await window.talkflow.settings.update({ lastSeenVersion: v }))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsLoaded])

  const closeWhatsNew = async (): Promise<void> => {
    setWhatsNew([])
    if (version.current && app.settings?.lastSeenVersion !== version.current) {
      app.setSettings(await window.talkflow.settings.update({ lastSeenVersion: version.current }))
    }
  }
  const knownTags = useMemo(() => tagCounts(files(app.tree).map((f) => f.tags)).map((x) => x.tag), [app.tree])

  const openAsk = (scope: AskScope): void => {
    setAskScope(scope)
    setAsking(true)
  }

  // ⌘J / Ctrl+J abre a pesquisa inteligente sobre a nota aberta (ou sobre todas, sem nota).
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'j') {
        e.preventDefault()
        setAsking((was) => {
          if (!was) setAskScope(app.selected ? 'note' : tag ? 'tag' : 'all')
          return !was
        })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [app.selected, tag])

  const showToast = (message: string, action?: Toast['action']): void => {
    setToast({ message, action })
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), action ? 8000 : 4000)
  }

  /** Aviso de Lixeira com "Desfazer": põe os arquivos de volta e reabre a nota, se era uma só. */
  const toastTrashed = (count: number, undoId: string | null, reopen?: string): void => {
    if (!undoId) return
    showToast(t.note.trashed(count), {
      label: t.note.undo,
      run: async () => {
        const back = await window.talkflow.library.undoTrash(undoId)
        await app.refresh()
        if (reopen && back.includes(reopen)) open(reopen)
        showToast(t.note.restored)
      }
    })
  }

  // Atalhos dentro da janela. Os de gravar e capturar valem também com o app em segundo plano.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const mod = window.talkflow.platform === 'darwin' ? e.metaKey : e.ctrlKey
      if (!mod || e.altKey) return
      const k = e.key.toLowerCase()
      if (k === 'n' && !e.shiftKey) {
        e.preventDefault()
        void newNote()
      } else if (k === ',') {
        e.preventDefault()
        setShowSettings(true)
      } else if (k === 'k' || (k === 'f' && e.shiftKey)) {
        e.preventDefault()
        document.querySelector<HTMLInputElement>('.search-input')?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const askTrashMany = (paths: string[]): Promise<boolean> => new Promise((done) => setPendingTrash({ paths, done }))

  const confirmTrashMany = async (): Promise<void> => {
    if (!pendingTrash) return
    const { paths, done } = pendingTrash
    setPendingTrash(null)
    const res = await window.talkflow.library.trashMany(paths)
    if (app.selected && paths.includes(app.selected)) open(null)
    await app.refresh()
    done(true)
    toastTrashed(res.count, res.undoId)
  }

  const open = (rel: string | null): void => {
    setShowSettings(false)
    setPreview('')
    if (rel) setTab(rel.startsWith(folders.notes) ? 'notes' : 'meetings')
    app.select(rel)
  }

  const newNote = async (): Promise<void> => {
    const rel = await window.talkflow.library.create()
    await app.refresh()
    open(rel)
  }

  const fallback = showSettings ? t.settings.title : tab === 'meetings' ? t.rail.meetings : t.rail.notes

  return (
    <div className={`shell platform-${window.talkflow.platform}`}>
      <Sidebar
        tree={app.tree}
        folders={folders}
        tab={tab}
        onTab={setTab}
        selected={app.selected}
        preview={preview}
        onSelect={open}
        onNewNote={() => void newNote()}
        onSettings={() => setShowSettings(true)}
        onAsk={() => openAsk(tag ? 'tag' : 'all')}
        onTrashMany={askTrashMany}
        pinned={app.settings?.pinned ?? []}
        tag={tag}
        onTag={setTag}
      />
      <main className="main">
        <TopBar
          crumbs={
            <Crumbs
              path={showSettings ? null : app.selected}
              folders={folders}
              fallback={fallback}
              onRenamed={async (p) => {
                await app.refresh()
                app.select(p)
              }}
            />
          }
          rec={rec}
          status={app.status}
          blockedReason={app.model.ready ? null : t.bar.missingModel}
        />
        {showSettings && app.settings ? (
          <SettingsView settings={app.settings} model={app.model} onChange={app.setSettings} onClose={() => setShowSettings(false)} onWhatsNew={() => setWhatsNew(CHANGELOG)} />
        ) : app.selected ? (
          <NoteView
            key={app.revision}
            path={app.selected}
            onPreview={setPreview}
            onToast={showToast}
            pinned={app.settings?.pinned.includes(app.selected) ?? false}
            onPinned={app.setSettings}
            onAsk={() => openAsk('note')}
            onOpenNote={open}
            knownTags={knownTags}
            onTagsChanged={() => void app.refresh()}
            onDeleted={async (undoId) => {
              const was = app.selected
              await app.refresh()
              open(null)
              toastTrashed(1, undoId, was ?? undefined)
            }}
          />
        ) : (
          <Welcome model={app.model} quality={app.settings?.transcriptionQuality} tab={tab} recording={rec.recording} onNewNote={() => void newNote()} />
        )}
      </main>
      <ConfirmDialog
        open={Boolean(pendingTrash)}
        title={pendingTrash && pendingTrash.paths.length === 1 ? t.confirm.trashOne : t.confirm.trashMany(pendingTrash?.paths.length ?? 0)}
        onCancel={() => {
          pendingTrash?.done(false)
          setPendingTrash(null)
        }}
        onConfirm={() => void confirmTrashMany()}
      />
      <AskDialog
        open={asking}
        notePath={showSettings ? null : app.selected}
        tag={tag}
        scope={askScope}
        onScope={setAskScope}
        onClose={() => setAsking(false)}
        onOpenNote={(rel) => {
          setAsking(false)
          open(rel)
        }}
        onSaved={async (rel) => {
          setAsking(false)
          await app.refresh()
          open(rel)
        }}
        onToast={showToast}
      />
      <WhatsNew releases={whatsNew} lang={app.settings?.uiLanguage ?? 'en'} onClose={() => void closeWhatsNew()} />
      {toast && (
        <div className="toast" role="status">
          <span>{toast.message}</span>
          {toast.action && (
            <button
              className="toast-action"
              onClick={() => {
                const run = toast.action!.run
                setToast(null)
                void run()
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

interface Toast {
  message: string
  action?: { label: string; run: () => Promise<void> | void }
}

interface WelcomeProps {
  model: ModelStatus
  quality?: TranscriptionQuality
  tab: Tab
  recording: boolean
  onNewNote: () => void
}

function Welcome({ model, quality, tab, recording, onNewNote }: WelcomeProps): React.JSX.Element {
  const t = useT().welcome
  return (
    <div className="doc">
      <div className="doc-col welcome">
        <SetupCard model={model} quality={quality} />
        {tab === 'meetings' && <FailedRecordings />}
        {tab === 'meetings' ? (
          <>
            <h1>{recording ? t.recordingTitle : t.idleTitle}</h1>
            <p className="lead">{recording ? t.recordingLead : t.idleLead}</p>
            {!recording && (
              <ol className="how">
                <li>
                  <Mic size={17} strokeWidth={1.75} aria-hidden />
                  {t.how1}
                </li>
                <li>
                  <AudioLines size={17} strokeWidth={1.75} aria-hidden />
                  {t.how2}
                </li>
                <li>
                  <ListChecks size={17} strokeWidth={1.75} aria-hidden />
                  {t.how3}
                </li>
              </ol>
            )}
          </>
        ) : (
          <>
            <h1>{t.notesTitle}</h1>
            <p className="lead">{t.notesLead}</p>
            <button className="btn" onClick={onNewNote}>
              <FilePlus2 size={15} strokeWidth={1.75} aria-hidden />
              {t.newNote}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
