import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { LANGS, type Lang } from '../../../shared/i18n'
import { SUMMARY_MODEL_DEFAULTS, SUMMARY_MODEL_OPTIONS } from '../../../shared/models'
import type { ActivityEvent, CopilotModel, ModelStatus, Settings as S, SummaryModels, SummaryProvider, SyncStatus } from '../../../shared/types'
import { useT } from '../i18n'
import { KNOWN_APP_NAMES } from '../lib/apps'
import { ModelLine, PermissionLines } from './Setup'
import { AudioTest } from './AudioTest'
import { SHORTCUTS, shortcutLabel } from '../../../shared/shortcuts'

interface Props {
  settings: S
  model: ModelStatus
  onChange: (s: S) => void
  onClose: () => void
  /** Abre as novidades de todas as versões. */
  onWhatsNew: () => void
}

export function SettingsView({ settings, model, onChange, onClose, onWhatsNew }: Props): React.JSX.Element {
  const t = useT().settings
  const [version, setVersion] = useState('')
  useEffect(() => void window.talkflow.appVersion().then(setVersion), [])
  const update = async (patch: Partial<S>): Promise<void> => onChange(await window.talkflow.settings.update(patch))
  const providers: { value: SummaryProvider; label: string }[] = [
    { value: 'auto', label: t.providerAuto },
    { value: 'claude-cli', label: t.providerCli },
    { value: 'api', label: t.providerApi },
    { value: 'copilot', label: t.providerCopilot }
  ]
  const provider = settings.summaryProvider
  const copilot = useCopilotModels(provider === 'copilot', settings.hasCopilotToken)
  // Um campo de modelo para cada caminho que o resumo pode usar com a opção escolhida.
  const models: { id: keyof SummaryModels; label: string }[] = [
    ...(provider === 'auto' || provider === 'claude-cli' ? [{ id: 'claude' as const, label: t.modelClaude }] : []),
    ...(provider === 'auto' || provider === 'api' ? [{ id: 'api' as const, label: t.modelApi }] : []),
    ...(provider === 'copilot' ? [{ id: 'copilot' as const, label: t.modelCopilot }] : [])
  ]

  return (
    <div className="doc">
      <div className="doc-col settings">
        <div className="settings-head">
          <h1>{t.title}</h1>
          <button className="icon-btn" onClick={onClose} aria-label={t.close} title={t.close}>
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <section className="set-group">
          <h2>{t.general}</h2>
          <div className="set-row">
            <label className="set-label" htmlFor="ui-lang">
              <span>{t.appLanguage}</span>
            </label>
            <select id="ui-lang" className="field select" value={settings.uiLanguage} onChange={(e) => void update({ uiLanguage: e.target.value as Lang })}>
              {LANGS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
          <div className="set-row">
            <div className="set-label">
              <span>{t.folder}</span>
              <code className="path">{settings.rootDir}</code>
              <span className="hint">{t.folderHint}</span>
            </div>
            <div className="btn-pair">
              <button className="btn" onClick={() => void window.talkflow.library.openRoot()}>
                {t.open}
              </button>
              <button className="btn" onClick={async () => onChange(await window.talkflow.library.chooseRoot())}>
                {t.change}
              </button>
            </div>
          </div>
        </section>

        <SyncSection settings={settings} onChange={onChange} />

        <section className="set-group">
          <h2>{t.meetings}</h2>
          <Toggle label={t.ask} hint={t.askHint} checked={settings.detectMeetings} onChange={(v) => void update({ detectMeetings: v })} />
          {settings.detectMeetings && (
            <Toggle label={t.autoRecord} hint={t.autoRecordHint} checked={settings.autoRecord} onChange={(v) => void update({ autoRecord: v })} />
          )}
          {settings.mutedApps.length > 0 && (
            <div className="set-row">
              <div className="set-label">
                <span>{t.muted}</span>
                <span className="hint">{settings.mutedApps.map((id) => KNOWN_APP_NAMES[id] ?? id).join(', ')}</span>
              </div>
              <button className="btn" onClick={() => void update({ mutedApps: [] })}>
                {t.askAgain}
              </button>
            </div>
          )}
          <div className="set-row">
            <label className="set-label" htmlFor="silence">
              <span>{t.silenceStop}</span>
              <span className="hint">{t.silenceStopHint}</span>
            </label>
            <select id="silence" className="field select" value={settings.silenceStopMinutes} onChange={(e) => void update({ silenceStopMinutes: Number(e.target.value) })}>
              {[2, 5, 10, 15, 30].map((n) => (
                <option key={n} value={n}>
                  {t.minutes(n)}
                </option>
              ))}
              <option value={0}>{t.silenceNever}</option>
            </select>
          </div>
          <Toggle
            label={t.liveTranscription}
            hint={t.liveTranscriptionHint}
            checked={settings.liveTranscription}
            onChange={(v) => void update({ liveTranscription: v })}
          />
          <Toggle
            label={t.announceRecording}
            hint={t.announceRecordingHint}
            checked={settings.announceRecording}
            onChange={(v) => void update({ announceRecording: v })}
          />
          <Toggle
            label={t.separateVoices}
            hint={t.separateVoicesHint}
            checked={settings.separateVoices}
            onChange={(v) => void update({ separateVoices: v })}
          />
          <Toggle label={t.drawFlows} hint={t.drawFlowsHint} checked={settings.drawFlows} onChange={(v) => void update({ drawFlows: v })} />
          <div className="set-row">
            <label className="set-label" htmlFor="audio-days">
              <span>{t.keepAudio}</span>
              <span className="hint">{t.keepAudioHint}</span>
            </label>
            <select id="audio-days" className="field select" value={settings.audioDays} onChange={(e) => void update({ audioDays: Number(e.target.value) })}>
              <option value={0}>{t.audioNow}</option>
              {[7, 30, 90].map((n) => (
                <option key={n} value={n}>
                  {t.audioDays(n)}
                </option>
              ))}
              <option value={-1}>{t.audioForever}</option>
            </select>
          </div>
          <Toggle label={t.checkUpdates} hint={t.checkUpdatesHint} checked={settings.checkUpdates} onChange={(v) => void update({ checkUpdates: v })} />
          <Toggle label={t.openAtLogin} hint={t.openAtLoginHint} checked={settings.openAtLogin} onChange={(v) => void update({ openAtLogin: v })} />
          <ActivitySection />
        </section>

        <section className="set-group">
          <h2>{t.transcription}</h2>
          <div className="set-row">
            <label className="set-label" htmlFor="quality">
              <span>{t.quality}</span>
              <span className="hint">{t.qualityHint}</span>
            </label>
            <select
              id="quality"
              className="field select"
              value={settings.transcriptionQuality}
              onChange={(e) => void update({ transcriptionQuality: e.target.value as S['transcriptionQuality'] })}
            >
              <option value="best">{t.qualityBest}</option>
              <option value="balanced">{t.qualityBalanced}</option>
              <option value="fast">{t.qualityFast}</option>
            </select>
          </div>
          <ModelLine model={model} quality={settings.transcriptionQuality} />
          <div className="set-row">
            <label className="set-label" htmlFor="lang">
              <span>{t.meetingLanguage}</span>
            </label>
            <select id="lang" className="field select" value={settings.language} onChange={(e) => void update({ language: e.target.value })}>
              <option value="en">{t.langEn}</option>
              <option value="pt">{t.langPt}</option>
              <option value="es">{t.langEs}</option>
              <option value="auto">{t.langAuto}</option>
            </select>
          </div>
        </section>

        <section className="set-group">
          <h2>{t.summary}</h2>
          <div className="set-row stack">
            <label className="set-label" htmlFor="provider">
              <span>{t.whoSummarizes}</span>
              <span className="hint">{t.modelHint}</span>
            </label>
            <select id="provider" className="field select" value={provider} onChange={(e) => void update({ summaryProvider: e.target.value as SummaryProvider })}>
              {providers.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          {models.map((m) => (
            <ModelRow key={m.id} id={m.id} label={m.label} value={settings.summaryModels[m.id]} options={m.id === 'copilot' && copilot.models.length ? copilot.models : SUMMARY_MODEL_OPTIONS[m.id].map((id) => ({ id, name: id }))} extra={m.id === 'copilot' ? <CopilotModelsNote state={copilot} t={t} /> : undefined} fallback={SUMMARY_MODEL_DEFAULTS[m.id]} hint={t.modelCustomHint} emptyLabel={t.modelEmpty} onCommit={(value) => void update({ summaryModels: { ...settings.summaryModels, [m.id]: value } })} />
          ))}
          {provider !== 'claude-cli' && provider !== 'copilot' && (
            <SecretRow
              id="apikey"
              label={t.apiKey}
              hint={settings.hasApiKey ? t.keySaved : t.keyOptional}
              placeholder={settings.hasApiKey ? '••••••••••••' : 'sk-ant-…'}
              saved={settings.hasApiKey}
              onSave={async (v) => onChange(await window.talkflow.settings.setApiKey(v))}
              t={t}
            />
          )}
          {provider === 'copilot' && (
            <SecretRow
              id="copilot-token"
              label={t.copilotToken}
              hint={settings.hasCopilotToken ? t.copilotTokenSaved : t.copilotTokenHint}
              placeholder={settings.hasCopilotToken ? '••••••••••••' : 'github_pat_…'}
              saved={settings.hasCopilotToken}
              onSave={async (v) => onChange(await window.talkflow.settings.setCopilotToken(v))}
              t={t}
            />
          )}
        </section>

        <section className="set-group">
          <h2>{window.talkflow.platform === 'darwin' ? t.permissions : t.audioTest}</h2>
          {window.talkflow.platform === 'darwin' && <PermissionLines />}
          <AudioTest />
        </section>

        <VoicesSection />

        <section className="set-group">
          <h2>{t.about}</h2>
          <div className="set-row">
            <span className="set-label">
              <span>{t.version(version)}</span>
              <span className="hint">{t.whatsNewHint}</span>
            </span>
            <button className="btn" onClick={onWhatsNew}>
              {t.whatsNew}
            </button>
          </div>
        </section>

        <section className="set-group">
          <h2>{t.shortcuts}</h2>
          {shortcutRows(t, window.talkflow.platform).map(([label, keys]) => (
            <div className="set-row" key={label}>
              <span className="set-label">
                <span>{label}</span>
              </span>
              <kbd className="kbd">{keys}</kbd>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}

function SyncSection({ settings, onChange }: { settings: S; onChange: (s: S) => void }): React.JSX.Element {
  const t = useT().settings
  const [remote, setRemote] = useState(settings.syncRemote)
  const [status, setStatus] = useState<SyncStatus>({ state: 'off' })
  useEffect(() => {
    void window.talkflow.sync.status().then(setStatus)
    return window.talkflow.sync.onStatus(setStatus)
  }, [])
  const connected = Boolean(settings.syncRemote)
  const dirty = remote.trim() !== settings.syncRemote && remote.trim() !== ''
  const save = async (value: string): Promise<void> => onChange(await window.talkflow.settings.update({ syncRemote: value.trim() }))
  const when = status.lastSync ? new Date(status.lastSync).toLocaleTimeString(settings.uiLanguage === 'pt' ? 'pt-BR' : 'en', { hour: '2-digit', minute: '2-digit' }) : null
  const line =
    !connected ? t.syncOff
    : status.state === 'syncing' ? t.syncing
    : status.state === 'error' ? t.syncFailed(t.syncErrors[status.error ?? ''] ?? status.error ?? '')
    : when ? t.syncedAt(when)
    : t.syncing

  return (
    <section className="set-group">
      <h2>{t.sync}</h2>
      <div className="set-row stack">
        <label className="set-label" htmlFor="sync-remote">
          <span>{t.syncRemote}</span>
          <span className="hint">{t.syncHint}</span>
        </label>
        <div className="key-row">
          <input
            id="sync-remote"
            className="field"
            placeholder={t.syncPlaceholder}
            value={remote}
            onChange={(e) => setRemote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && dirty) void save(remote)
            }}
            autoComplete="off"
            spellCheck={false}
          />
          <button className="btn" disabled={!dirty} onClick={() => void save(remote)}>
            {t.syncConnect}
          </button>
        </div>
        <span className={status.state === 'error' && connected ? 'hint error' : 'hint'} role="status">
          {dirty ? t.syncUnsaved : line}
        </span>
        {connected && status.conflicts ? <span className="hint">{t.syncConflicts(status.conflicts)}</span> : null}
        {connected && status.backup && <span className="hint">{t.syncBackup}</span>}
        {connected && (
          <div className="sync-actions">
            <button className="btn" disabled={status.state === 'syncing'} onClick={() => void window.talkflow.sync.now()}>
              {t.syncNow}
            </button>
            {status.backup && (
              <button className="btn" onClick={() => void window.talkflow.sync.openBackup()}>
                {t.openBackup}
              </button>
            )}
            <button
              className="btn ghost sync-off"
              onClick={async () => {
                setRemote('')
                await save('')
              }}
            >
              {t.syncDisconnect}
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

/** Histórico de detecção: o que o app viu e fez com cada chamada, mais recente primeiro. */
function ActivitySection(): React.JSX.Element {
  const all = useT()
  const t = all.settings
  const [events, setEvents] = useState<ActivityEvent[] | null>(null)
  const [copied, setCopied] = useState(false)
  const load = async (): Promise<void> => setEvents(await window.talkflow.activity.recent())
  const when = (iso: string): string =>
    new Date(iso).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'medium' })
  const lines = (events ?? []).map((e) => `${when(e.at)}  ${all.activity.describe(e)}`)
  const copy = async (): Promise<void> => {
    await navigator.clipboard.writeText(lines.join('\n'))
    setCopied(true)
    setTimeout(() => setCopied(false), 1_500)
  }
  return (
    <>
      <div className="set-row">
        <div className="set-label">
          <span>{t.activity}</span>
          <span className="hint">{t.activityHint}</span>
        </div>
        <div className="btn-pair">
          {events && lines.length > 0 && (
            <button className="btn" onClick={() => void copy()}>
              {copied ? t.activityCopied : t.activityCopy}
            </button>
          )}
          <button className="btn" onClick={() => (events ? setEvents(null) : void load())}>
            {events ? t.activityHide : t.activityShow}
          </button>
        </div>
      </div>
      {events && (
        <ul className="activity-list">
          {lines.length === 0 ? <li className="hint">{t.activityEmpty}</li> : lines.map((l, i) => <li key={i}>{l}</li>)}
        </ul>
      )}
    </>
  )
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }): React.JSX.Element {
  return (
    <label className="set-row toggle-row">
      <span className="set-label">
        <span>{label}</span>
        {hint && <span className="hint">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

function shortcutRows(t: ReturnType<typeof useT>['settings'], platform: string): [string, string][] {
  const mod = platform === 'darwin' ? '⌘' : 'Ctrl+'
  return [
    [t.shortcutRecord, shortcutLabel(SHORTCUTS.record, platform)],
    [t.shortcutCapture, shortcutLabel(SHORTCUTS.capture, platform)],
    [t.shortcutNewNote, `${mod}N`],
    [t.shortcutFind, `${mod}K`],
    [t.shortcutFindInNote, `${mod}F`],
    [t.shortcutCopyMd, platform === 'darwin' ? '⌘⇧C' : 'Ctrl+Shift+C'],
    [t.shortcutAsk, `${mod}J`],
    [t.shortcutSettings, `${mod},`]
  ]
}

/** Pessoas cuja voz o app reconhece; dá para esquecer cada uma. */
function VoicesSection(): React.JSX.Element | null {
  const t = useT().settings
  const [people, setPeople] = useState<{ name: string; samples: number }[] | null>(null)
  useEffect(() => void window.talkflow.voices.people().then(setPeople), [])
  if (!people) return null
  return (
    <section className="set-group">
      <h2>{t.voices}</h2>
      <p className="hint set-intro">{t.voicesHint}</p>
      {people.length === 0 && <p className="hint">{t.voicesEmpty}</p>}
      {people.map((p) => (
        <div className="set-row" key={p.name}>
          <span className="set-label">
            <span>{p.name}</span>
            <span className="hint">{t.voiceSamples(p.samples)}</span>
          </span>
          <button className="btn" onClick={async () => setPeople(await window.talkflow.voices.forget(p.name))}>
            {t.forgetVoice}
          </button>
        </div>
      ))}
    </section>
  )
}

interface ModelRowProps {
  id: string
  label: string
  value: string
  options: readonly CopilotModel[]
  extra?: React.ReactNode
  fallback: string
  hint: string
  emptyLabel: string
  onCommit: (value: string) => void
}

/** Campo de modelo: sugestões na lista, mas aceita qualquer nome. Grava ao sair do campo ou com Enter. */
function ModelRow({ id, label, value, options, extra, fallback, hint, emptyLabel, onCommit }: ModelRowProps): React.JSX.Element {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  const commit = (): void => {
    if (text.trim() !== value) onCommit(text.trim())
  }
  return (
    <div className="set-row stack">
      <label className="set-label" htmlFor={`model-${id}`}>
        <span>{label}</span>
        <span className="hint">{hint}</span>
      </label>
      <input
        id={`model-${id}`}
        className="field"
        list={`models-${id}`}
        value={text}
        placeholder={fallback || emptyLabel}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
        autoComplete="off"
        spellCheck={false}
      />
      <datalist id={`models-${id}`}>
        {options.map((o) => (
          <option key={o.id} value={o.id} label={o.name === o.id ? undefined : o.name} />
        ))}
      </datalist>
      {extra}
    </div>
  )
}

interface SecretRowProps {
  id: string
  label: string
  hint: string
  placeholder: string
  saved: boolean
  onSave: (value: string | null) => Promise<void>
  t: ReturnType<typeof useT>['settings']
}

/** Chave ou token guardado no cofre do sistema: nunca volta para a janela. O erro aparece junto do campo. */
function SecretRow({ id, label, hint, placeholder, saved, onSave, t }: SecretRowProps): React.JSX.Element {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <div className="set-row stack">
      <label className="set-label" htmlFor={id}>
        <span>{label}</span>
        <span className="hint">{hint}</span>
      </label>
      <div className="key-row">
        <input id={id} className="field" type="password" placeholder={placeholder} value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" />
        <button
          className="btn"
          disabled={!value.trim()}
          onClick={async () => {
            setError(null)
            try {
              await onSave(value)
              setValue('')
            } catch (err) {
              setError((err as Error).message)
            }
          }}
        >
          {t.save}
        </button>
        {saved && (
          <button className="btn ghost" onClick={() => void onSave(null)}>
            {t.remove}
          </button>
        )}
      </div>
      {error && <span className="hint error">{error}</span>}
    </div>
  )
}

interface CopilotModelsState {
  models: CopilotModel[]
  loading: boolean
  /** Motivo de a lista não ter vindo (`no-token`, `unauthorized`…); vazio quando veio. */
  failed: string | null
  refresh: () => void
}

/** Busca no Copilot os modelos da conta logada; refaz quando o token salvo muda. */
function useCopilotModels(active: boolean, hasToken: boolean): CopilotModelsState {
  const [models, setModels] = useState<CopilotModel[]>([])
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!active) return
    let stale = false
    setLoading(true)
    void window.talkflow.settings.copilotModels().then((r) => {
      if (stale) return
      setLoading(false)
      setModels(r.ok ? r.models : [])
      setFailed(r.ok ? null : r.reason)
    })
    return () => {
      stale = true
    }
  }, [active, hasToken, tick])
  return { models, loading, failed, refresh: () => setTick((n) => n + 1) }
}

function CopilotModelsNote({ state, t }: { state: CopilotModelsState; t: ReturnType<typeof useT>['settings'] }): React.JSX.Element {
  const text = state.failed ? t.modelsFailed(t.modelsReasons[state.failed] ?? state.failed) : state.models.length ? t.modelsLoaded(state.models.length) : ''
  return (
    <div className="key-row">
      <span className={state.failed ? 'hint error' : 'hint'}>{text}</span>
      <button className="btn ghost" disabled={state.loading} onClick={state.refresh}>
        {t.modelsRefresh}
      </button>
    </div>
  )
}
