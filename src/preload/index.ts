import type { AnswerNoteInput } from '../shared/answer-note'
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { ActivityEvent, AskResult, CopilotModelsResult, FailedRecording, LibraryNode, ModelStatus, PipelineStatus, Settings, SyncStatus, Track } from '../shared/types'
import type { RecordingState, StartCommand, StartExtra } from '../shared/recording'

type Unsubscribe = () => void

function on<T>(channel: string, cb: (payload: T) => void): Unsubscribe {
  const handler = (_e: IpcRendererEvent, payload: T): void => cb(payload)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

export type { RecordingState }

export interface Permissions {
  microphone: string
  screen: string
}

const api = {
  platform: process.platform,
  appVersion: (): Promise<string> => ipcRenderer.invoke('app:version'),
  settings: {
    get: (): Promise<Settings> => ipcRenderer.invoke('settings:get'),
    update: (patch: Partial<Settings>): Promise<Settings> => ipcRenderer.invoke('settings:update', patch),
    setApiKey: (key: string | null): Promise<Settings> => ipcRenderer.invoke('settings:setApiKey', key),
    setCopilotToken: (token: string | null): Promise<Settings> => ipcRenderer.invoke('settings:setCopilotToken', token),
    copilotModels: (): Promise<CopilotModelsResult> => ipcRenderer.invoke('copilot:models')
  },
  library: {
    tree: (): Promise<LibraryNode[]> => ipcRenderer.invoke('library:tree'),
    read: (rel: string): Promise<string> => ipcRenderer.invoke('library:read', rel),
    search: (query: string): Promise<{ path: string; snippet: string }[]> => ipcRenderer.invoke('library:search', query),
    write: (rel: string, content: string): Promise<void> => ipcRenderer.invoke('library:write', rel, content),
    create: (title?: string): Promise<string> => ipcRenderer.invoke('library:create', title),
    rename: (rel: string, title: string): Promise<string> => ipcRenderer.invoke('library:rename', rel, title),
    /** Devolve a chave para desfazer (ou null se nada foi para a Lixeira). */
    trash: (rel: string): Promise<string | null> => ipcRenderer.invoke('library:trash', rel),
    trashMany: (rels: string[]): Promise<{ count: number; undoId: string | null }> => ipcRenderer.invoke('library:trashMany', rels),
    undoTrash: (id: string): Promise<string[]> => ipcRenderer.invoke('library:undoTrash', id),
    setPinned: (rel: string, pinned: boolean): Promise<Settings> => ipcRenderer.invoke('library:setPinned', rel, pinned),
    reveal: (rel: string): Promise<void> => ipcRenderer.invoke('library:reveal', rel),
    resummarize: (rel: string): Promise<{ ok: true; markdown: string } | { ok: false; error: string }> => ipcRenderer.invoke('note:resummarize', rel),
    openRoot: (): Promise<string> => ipcRenderer.invoke('library:openRoot'),
    chooseRoot: (): Promise<Settings> => ipcRenderer.invoke('library:chooseRoot'),
    onChanged: (cb: (p: { open?: string; synced?: string[] }) => void): Unsubscribe => on('library:changed', cb),
    onNoteChangedOutside: (cb: (p: { path: string; quiet?: boolean }) => void): Unsubscribe => on('note:changedOutside', cb)
  },
  ai: {
    /** Pergunta sobre uma nota (`path`), sobre as notas de uma tag, ou sobre todas (`null`). */
    ask: (question: string, path: string | null, tag: string | null = null): Promise<AskResult> => ipcRenderer.invoke('ai:ask', question, path, tag),
    /** Salva a resposta como nota nova em Notas; devolve o caminho dela. */
    saveNote: (input: AnswerNoteInput): Promise<string> => ipcRenderer.invoke('ai:saveNote', input)
  },
  sync: {
    status: (): Promise<SyncStatus> => ipcRenderer.invoke('sync:status'),
    now: (): Promise<SyncStatus> => ipcRenderer.invoke('sync:now'),
    openBackup: (): Promise<void> => ipcRenderer.invoke('sync:openBackup'),
    onStatus: (cb: (s: SyncStatus) => void): Unsubscribe => on('sync:status', cb)
  },
  recording: {
    begin: (origin?: string, extra?: StartExtra): Promise<{ id: string; startedAt: string }> => ipcRenderer.invoke('rec:begin', origin, extra),
    chunk: (track: Track, data: ArrayBuffer): void => ipcRenderer.send('rec:chunk', track, data),
    stop: (): Promise<void> => ipcRenderer.invoke('rec:stop'),
    autoStopped: (info: { reason: 'silence'; minutes: number } | { reason: 'meeting'; app: string }): Promise<void> =>
      ipcRenderer.invoke('rec:autoStopped', info),
    state: (): Promise<RecordingState> => ipcRenderer.invoke('rec:state'),
    startFailed: (message: string): Promise<void> => ipcRenderer.invoke('rec:startFailed', message),
    inputEvent: (track: Track, event: 'lost' | 'restored' | 'switched'): Promise<void> => ipcRenderer.invoke('rec:inputEvent', track, event),
    onState: (cb: (s: RecordingState) => void): Unsubscribe => on('recording:state', cb),
    onStartCommand: (cb: (p: StartCommand) => void): Unsubscribe => on('command:start', cb),
    onStopCommand: (cb: (p: { reason?: string; app?: string; force?: boolean }) => void): Unsubscribe => on('command:stop', cb),
    setPaused: (paused: boolean): Promise<void> => ipcRenderer.invoke('rec:setPaused', paused),
    onPauseCommand: (cb: () => void): Unsubscribe => on('command:pause', cb),
    onResumeCommand: (cb: () => void): Unsubscribe => on('command:resume', cb)
  },
  widget: {
    command: (cmd: 'pause' | 'resume' | 'stop' | 'capture'): Promise<void> => ipcRenderer.invoke('widget:command', cmd)
  },
  failed: {
    list: (): Promise<FailedRecording[]> => ipcRenderer.invoke('recordings:failed'),
    retry: (id: string): Promise<void> => ipcRenderer.invoke('recordings:retry', id),
    discard: (id: string): Promise<void> => ipcRenderer.invoke('recordings:discard', id),
    onChanged: (cb: () => void): Unsubscribe => on('recordings:changed', cb)
  },
  pipeline: {
    status: (): Promise<PipelineStatus> => ipcRenderer.invoke('pipeline:status'),
    onStatus: (cb: (s: PipelineStatus) => void): Unsubscribe => on('pipeline:status', cb)
  },
  model: {
    status: (): Promise<ModelStatus> => ipcRenderer.invoke('model:status'),
    download: (): Promise<void> => ipcRenderer.invoke('model:download'),
    onStatus: (cb: (s: ModelStatus) => void): Unsubscribe => on('model:status', cb)
  },
  permissions: {
    status: (): Promise<Permissions> => ipcRenderer.invoke('perm:status'),
    askMic: (): Promise<boolean> => ipcRenderer.invoke('perm:askMic'),
    openSettings: (kind: 'microphone' | 'screen'): Promise<void> => ipcRenderer.invoke('perm:openSettings', kind)
  },
  prompt: {
    answer: (answer: 'record' | 'later' | 'never'): Promise<void> => ipcRenderer.invoke('prompt:answer', answer)
  },
  activity: {
    recent: (): Promise<ActivityEvent[]> => ipcRenderer.invoke('activity:recent')
  },
  window: { show: (): Promise<void> => ipcRenderer.invoke('window:show') },
  audio: {
    /** Trecho da reunião a partir de `fromSec` (ogg/opus), ou por que não deu. */
    clip: (rel: string, fromSec: number): Promise<{ ok: true; data: Uint8Array } | { ok: false; reason: 'gone' | 'error' }> =>
      ipcRenderer.invoke('audio:clip', rel, fromSec)
  },
  voices: {
    people: (): Promise<{ name: string; updatedAt: string; samples: number }[]> => ipcRenderer.invoke('voices:people'),
    forget: (name: string): Promise<{ name: string; updatedAt: string; samples: number }[]> => ipcRenderer.invoke('voices:forget', name),
    learn: (rel: string, names: Record<string, string>): Promise<void> => ipcRenderer.invoke('voices:learn', rel, names),
    labels: (rel: string): Promise<string[]> => ipcRenderer.invoke('voices:labels', rel)
  },
  update: {
    get: (): Promise<{ version: string; state: 'available' | 'ready' } | null> => ipcRenderer.invoke('update:get'),
    apply: (): Promise<void> => ipcRenderer.invoke('update:apply'),
    onInfo: (cb: (info: { version: string; state: 'available' | 'ready' }) => void): Unsubscribe => on('update:info', cb)
  }
}

contextBridge.exposeInMainWorld('talkflow', api)

export type TalkflowApi = typeof api
