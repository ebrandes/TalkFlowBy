import type { AnswerNoteInput } from '../shared/answer-note'
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import type { CopilotModelsResult, Settings, Track } from '../shared/types'
import { askNotes } from './ask'
import { askMicrophone, readPermissions } from './capture'
import type { Controller } from './controller'
import * as lib from './library'
import { searchNotes } from './search'
import { audioClip, findSessionDir } from './playback'
import { forgetPerson, learnNames, renameNotePath } from './voices/prints'
import { join } from 'node:path'
import { listCopilotModels } from './copilot-models'
import { aiOptions, getCopilotToken, getSettings, setApiKey, setCopilotToken, tr, updateSettings } from './settings'

const root = (): string => getSettings().rootDir

/** Todos os canais entre a janela e o processo principal ficam aqui. */
export function registerIpc(c: Controller): void {
  ipcMain.handle('settings:get', () => getSettings())
  ipcMain.handle('settings:update', async (_e, patch: Partial<Settings>) => {
    const next = await updateSettings(patch)
    if (patch.detectMeetings === true) await c.detector.start()
    if (patch.detectMeetings === false) c.detector.stop()
    if (patch.rootDir) {
      c.watcher.start(next.rootDir)
      c.send('library:changed', {})
    }
    if (patch.uiLanguage) c.tray?.refresh()
    if (patch.transcriptionQuality) await c.refreshModel()
    if (patch.checkUpdates === true) c.updater.start()
    if (patch.checkUpdates === false) c.updater.stop()
    if (patch.syncRemote !== undefined || patch.rootDir) c.sync.restart()
    return next
  })
  ipcMain.handle('settings:setApiKey', (_e, key: string | null) => setApiKey(key))
  ipcMain.handle('copilot:models', async (): Promise<CopilotModelsResult> => {
    try {
      return { ok: true, models: await listCopilotModels(getCopilotToken()) }
    } catch (err) {
      const msg = (err as Error).message
      return { ok: false, reason: /fetch failed|ENOTFOUND|ETIMEDOUT|timeout|aborted/i.test(msg) ? 'offline' : msg }
    }
  })
  ipcMain.handle('settings:setCopilotToken', (_e, token: string | null) => setCopilotToken(token))

  ipcMain.handle('library:tree', () => lib.listTree(root(), getSettings().folders))
  ipcMain.handle('library:search', (_e, query: string) => searchNotes(root(), query))
  ipcMain.handle('ai:ask', (_e, question: string, path: string | null, tag?: string | null) => {
    const s = getSettings()
    return askNotes(root(), question, path, { ...aiOptions(), lang: s.uiLanguage, tag: typeof tag === 'string' ? tag : null })
  })
  ipcMain.handle('library:read', (_e, rel: string) => lib.readNote(root(), rel))
  // Toda mudança nas notas agenda uma sincronização (um minuto depois, para juntar as edições).
  const edited = <T>(p: Promise<T>): Promise<T> => p.finally(() => c.sync.soon())
  ipcMain.handle('ai:saveNote', async (_e, input: AnswerNoteInput) => {
    const s = getSettings()
    const when = new Date().toLocaleString(s.uiLanguage === 'pt' ? 'pt-BR' : 'en-US', { dateStyle: 'short', timeStyle: 'short' })
    const rel = await edited(lib.saveAnswerNote(root(), s.folders.notes, input, { asked: tr().ask.askedAt(when), sources: tr().ask.sources }))
    c.send('library:changed', {})
    return rel
  })
  ipcMain.handle('library:write', (_e, rel: string, content: string) => edited(lib.writeNote(root(), rel, content)))
  ipcMain.handle('library:create', (_e, title?: string) => edited(lib.createNote(root(), getSettings().folders.notes, title ?? tr().main.newNote)))
  ipcMain.handle('library:rename', async (_e, rel: string, title: string) => {
    const next = await edited(lib.renameNote(root(), rel, title))
    // Nota fixada continua fixada com o nome novo.
    const pinned = getSettings().pinned
    if (next !== rel && pinned.includes(rel)) await updateSettings({ pinned: pinned.map((p) => (p === rel ? next : p)) })
    // As vozes guardadas da reunião seguem a nota.
    if (next !== rel) await c.voicePrints.update((f) => renameNotePath(f, rel, next)).catch(() => undefined)
    return next
  })
  ipcMain.handle('library:trash', async (_e, rel: string) => (await edited(lib.trashNotes(root(), [rel]))).undoId)
  ipcMain.handle('library:trashMany', (_e, rels: string[]) => edited(lib.trashNotes(root(), rels)))
  ipcMain.handle('library:undoTrash', (_e, id: string) => edited(lib.undoTrash(id)))
  ipcMain.handle('library:setPinned', async (_e, rel: string, pinned: boolean) => {
    const set = new Set(getSettings().pinned)
    if (pinned) set.add(rel)
    else set.delete(rel)
    return updateSettings({ pinned: [...set] })
  })
  ipcMain.handle('note:resummarize', (_e, rel: string) => edited(c.resummarize(rel)))
  ipcMain.handle('library:reveal', (_e, rel: string) => lib.revealNote(root(), rel))
  ipcMain.handle('library:openRoot', () => shell.openPath(root()))
  // Trocar a pasta das notas (por exemplo, para um vault do Obsidian).
  ipcMain.handle('library:chooseRoot', async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender) ?? undefined
    const res = await dialog.showOpenDialog(win!, { properties: ['openDirectory', 'createDirectory'], defaultPath: root() })
    if (res.canceled || !res.filePaths[0]) return getSettings()
    const next = await updateSettings({ rootDir: res.filePaths[0] })
    await lib.ensureRoot(next.rootDir, next.folders)
    c.watcher.start(next.rootDir)
    c.send('library:changed', {})
    c.sync.restart()
    return next
  })

  ipcMain.handle('sync:status', () => c.sync.status)
  ipcMain.handle('sync:now', () => c.sync.now())
  ipcMain.handle('sync:openBackup', () => c.sync.status.backup && shell.openPath(c.sync.status.backup))

  ipcMain.handle('rec:begin', async (_e, origin?: string, extra?: { title?: string; auto?: boolean; appId?: string }) => {
    const s = await c.store.begin(origin, {
      title: typeof extra?.title === 'string' ? extra.title.slice(0, 200) : undefined,
      auto: extra?.auto === true,
      appId: typeof extra?.appId === 'string' ? extra.appId : undefined
    })
    c.onRecordingBegun(s)
    void c.startLive(s.dir)
    void c.warnIfLowDisk()
    c.setRecording(true)
    c.setStatus({ stage: 'recording' })
    return { id: s.id, startedAt: s.startedAt.toISOString() }
  })
  ipcMain.on('rec:chunk', (_e, track: Track, chunk: ArrayBuffer) => {
    c.noteChunk()
    c.store.append(track, chunk)
  })
  ipcMain.handle('rec:startFailed', (_e, message: string) => c.onStartFailed(String(message).slice(0, 300)))
  ipcMain.handle('rec:inputEvent', (_e, track: string, event: 'lost' | 'restored' | 'switched') => {
    if (['lost', 'restored', 'switched'].includes(event)) c.onInputEvent(track === 'system' ? 'system' : 'mic', event)
  })
  ipcMain.handle('activity:recent', () => c.activity.recent())
  ipcMain.handle('rec:stop', () => c.finishRecording())
  ipcMain.handle('rec:autoStopped', (_e, info: { reason: 'silence'; minutes: number } | { reason: 'meeting'; app: string }) => {
    c.notify(info.reason === 'silence' ? tr().autoStop.silence(info.minutes) : tr().autoStop.meetingEnded(info.app))
    if (info.reason === 'silence') c.onSilenceStopped()
  })
  ipcMain.handle('rec:state', () => c.recordingState())
  ipcMain.handle('rec:setPaused', (_e, paused: boolean) => c.setPaused(paused))
  ipcMain.handle('widget:command', (_e, cmd: 'pause' | 'resume' | 'stop' | 'capture') => c.widgetCommand(cmd))
  ipcMain.handle('pipeline:status', () => c.status)
  ipcMain.handle('recordings:failed', async () => (await c.failedRecordings()).map(({ dir: _dir, ...rest }) => rest))
  ipcMain.handle('recordings:retry', (_e, id: string) => c.retryRecording(id))
  ipcMain.handle('recordings:discard', (_e, id: string) => c.discardRecording(id))

  ipcMain.handle('model:status', () => c.refreshModel())
  ipcMain.handle('model:download', () => c.downloadModel())

  ipcMain.handle('perm:status', () => readPermissions())
  ipcMain.handle('perm:askMic', () => askMicrophone())
  ipcMain.handle('perm:openSettings', (_e, kind: 'microphone' | 'screen') => {
    if (process.platform === 'darwin') {
      const pane = kind === 'microphone' ? 'Privacy_Microphone' : 'Privacy_ScreenCapture'
      return shell.openExternal(`x-apple.systempreferences:com.apple.preference.security?${pane}`)
    }
    return shell.openExternal('ms-settings:privacy-microphone')
  })

  ipcMain.handle('prompt:answer', (_e, answer: 'record' | 'later' | 'never') => c.answerPrompt(answer))
  ipcMain.handle('window:show', () => c.show())
  ipcMain.handle('app:version', () => app.getVersion())

  // Ouvir o trecho de uma fala da transcrição.
  ipcMain.handle('audio:clip', async (_e, rel: string, fromSec: number) => {
    try {
      const md = await lib.readNote(root(), rel)
      const dir = await findSessionDir(join(root(), '.audio'), rel, md)
      if (!dir) return { ok: false as const, reason: 'gone' as const }
      const data = await audioClip(dir, Math.max(0, Number(fromSec) || 0))
      return { ok: true as const, data: new Uint8Array(data) }
    } catch (err) {
      return { ok: false as const, reason: (err as Error).message === 'no-audio' ? ('gone' as const) : ('error' as const) }
    }
  })

  // Vozes lembradas.
  ipcMain.handle('voices:people', () => c.voicePrints.people())
  ipcMain.handle('voices:forget', async (_e, name: string) => {
    await c.voicePrints.update((f) => forgetPerson(f, String(name)))
    return c.voicePrints.people()
  })
  ipcMain.handle('voices:learn', async (_e, rel: string, names: Record<string, string>) => {
    if (!names || typeof names !== 'object') return
    await c.voicePrints.update((f) => learnNames(f, rel, names))
  })
  /** Rótulos da nota que têm a voz guardada (para corrigir um nome dado pelo app). */
  ipcMain.handle('voices:labels', async (_e, rel: string) => Object.keys((await c.voicePrints.read()).notes[rel]?.voices ?? {}))
  ipcMain.handle('update:get', () => c.update)
  ipcMain.handle('update:apply', () => c.update && c.updater.apply(c.update))
}
