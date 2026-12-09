import { app, safeStorage } from 'electron'
import { existsSync, readFileSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { dict, langFromLocale } from '../shared/i18n'
import { cleanModel, defaultQuality } from '../shared/models'
import type { Settings, SummaryModels } from '../shared/types'
import type { AiOptions } from './pipeline/summarize'
import { followUiLanguage, repairedLanguage } from './language'
import { migrateAudio } from './audio-retention'

interface Stored extends Omit<Settings, 'hasApiKey' | 'hasCopilotToken'> {
  /** Até a 0.4.0: guardar o áudio (sim/não). Virou `audioDays`. */
  keepAudio?: boolean
  apiKeyEncrypted?: string
  copilotTokenEncrypted?: string
  /** O idioma das reuniões já foi acertado com o do app (veja `migrateLanguage`). */
  languageMigrated?: boolean
}

const file = (): string => join(app.getPath('userData'), 'settings.json')

/** Idioma da transcrição pelo idioma do sistema; dá para trocar nas configurações. */
function defaultLanguage(): string {
  const locale = (app.getPreferredSystemLanguages()[0] ?? app.getLocale()).toLowerCase()
  if (locale.startsWith('pt')) return 'pt'
  if (locale.startsWith('es')) return 'es'
  return 'en'
}

/** Corrige, uma vez, o idioma das reuniões de quem veio da 0.2.0 (veja `repairedLanguage`). */
function migrateLanguage(stored: Partial<Stored>): Partial<Stored> {
  if (stored.languageMigrated || !stored.uiLanguage || !stored.language) return {}
  const ui = langFromLocale(app.getPreferredSystemLanguages()[0] ?? app.getLocale())
  const language = repairedLanguage(stored, { ui, language: defaultLanguage() })
  return language ? { language, languageMigrated: true } : { languageMigrated: true }
}

function defaults(): Stored {
  const uiLanguage = langFromLocale(app.getPreferredSystemLanguages()[0] ?? app.getLocale())
  return {
    // TALKFLOWBY_ROOT: pasta de notas separada, usada pelos testes do app.
    rootDir: process.env.TALKFLOWBY_ROOT || join(app.getPath('documents'), 'TalkFlowBy'),
    uiLanguage,
    folders: { ...dict(uiLanguage).folders },
    language: defaultLanguage(),
    languageMigrated: true,
    summaryProvider: 'auto',
    audioDays: 30,
    summaryModels: { claude: '', api: '', copilot: '' },
    liveTranscription: true,
    announceRecording: true,
    pinned: [],
    detectMeetings: true,
    autoRecord: true,
    silenceStopMinutes: 5,
    drawFlows: true,
    separateVoices: true,
    transcriptionQuality: defaultQuality(process.platform, process.arch),
    mutedApps: [],
    checkUpdates: true,
    openAtLogin: true,
    syncRemote: ''
  }
}

let cache: Stored | null = null

function load(): Stored {
  if (cache) return cache
  let stored: Partial<Stored> = {}
  if (existsSync(file())) {
    try {
      stored = JSON.parse(readFileSync(file(), 'utf8'))
    } catch {
      stored = {}
    }
  }
  // Quem já usava o app antes das "Novidades" (0.6.0) vê o que mudou; instalação nova não.
  const seen: Partial<Stored> = existsSync(file()) && stored.lastSeenVersion === undefined ? { lastSeenVersion: '0.5.0' } : {}
  const migrated = { ...migrateLanguage(stored), ...migrateAudio(stored), ...seen }
  cache = { ...defaults(), ...stored, ...inherited(stored), ...migrated }
  // Fixa idioma e nomes de pasta na primeira abertura; trocar o idioma do sistema depois não move as notas.
  if (!stored.folders || !stored.uiLanguage || migrated.languageMigrated || migrated.audioDays !== undefined || seen.lastSeenVersion) void save(cache)
  return cache
}

/**
 * Quem usou a versão só em português já tem as pastas "Reuniões" e "Notas" (ou transcrição em
 * português): continua em português, com as mesmas pastas, mesmo num sistema em inglês.
 */
function inherited(stored: Partial<Stored>): Partial<Stored> {
  if (stored.folders && stored.uiLanguage) return {}
  const root = stored.rootDir ?? defaults().rootDir
  const ptFolders = dict('pt').folders
  const hasPtFolders = existsSync(join(root, ptFolders.meetings)) || existsSync(join(root, ptFolders.notes))
  if (!hasPtFolders && stored.language !== 'pt') return {}
  return {
    uiLanguage: stored.uiLanguage ?? 'pt',
    folders: stored.folders ?? { ...ptFolders }
  }
}

async function save(next: Stored): Promise<void> {
  cache = next
  await mkdir(app.getPath('userData'), { recursive: true })
  await writeFile(file(), JSON.stringify(next, null, 2), 'utf8')
}

export function getSettings(): Settings {
  const { apiKeyEncrypted, copilotTokenEncrypted, languageMigrated: _, ...rest } = load()
  return { ...rest, hasApiKey: Boolean(apiKeyEncrypted), hasCopilotToken: Boolean(copilotTokenEncrypted) }
}

/** Mantém só nomes de modelo válidos, completando o que faltar com o que já estava salvo. */
function mergedModels(current: SummaryModels, patch: Partial<SummaryModels>): SummaryModels {
  return {
    claude: cleanModel(patch.claude ?? current.claude),
    api: cleanModel(patch.api ?? current.api),
    copilot: cleanModel(patch.copilot ?? current.copilot)
  }
}

export async function updateSettings(patch: Partial<Omit<Settings, 'hasApiKey' | 'hasCopilotToken'>>): Promise<Settings> {
  const current = load()
  const next = { ...current, ...followUiLanguage(current, patch) }
  if (patch.summaryModels) next.summaryModels = mergedModels(current.summaryModels, patch.summaryModels)
  await save(next)
  if (patch.openAtLogin !== undefined && app.isPackaged) {
    app.setLoginItemSettings({ openAtLogin: patch.openAtLogin, args: ['--hidden'] })
  }
  return getSettings()
}

/** A chave fica cifrada pelo chaveiro do sistema; nunca volta para a janela. */
export async function setApiKey(key: string | null): Promise<Settings> {
  const current = load()
  if (!key) {
    const { apiKeyEncrypted: _, ...rest } = current
    await save(rest)
  } else {
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Secure storage is not available on this system.')
    await save({ ...current, apiKeyEncrypted: safeStorage.encryptString(key.trim()).toString('base64') })
  }
  return getSettings()
}

/** O token do Copilot CLI (token fino do GitHub com a permissão "Copilot Requests") fica cifrado também. */
export async function setCopilotToken(token: string | null): Promise<Settings> {
  const current = load()
  if (!token?.trim()) {
    const { copilotTokenEncrypted: _, ...rest } = current
    await save(rest)
  } else {
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Secure storage is not available on this system.')
    await save({ ...current, copilotTokenEncrypted: safeStorage.encryptString(token.trim()).toString('base64') })
  }
  return getSettings()
}

/** Textos no idioma escolhido, para o processo principal (bandeja, avisos, notas). */
export function tr(): ReturnType<typeof dict> {
  return dict(load().uiLanguage)
}

export function getApiKey(): string | null {
  const enc = load().apiKeyEncrypted
  if (!enc) return null
  try {
    return safeStorage.decryptString(Buffer.from(enc, 'base64'))
  } catch {
    return null
  }
}

export function getCopilotToken(): string | null {
  const enc = load().copilotTokenEncrypted
  if (!enc) return null
  try {
    return safeStorage.decryptString(Buffer.from(enc, 'base64'))
  } catch {
    return null
  }
}

/** Tudo que o resumo e a pesquisa precisam saber do caminho escolhido: provedor, chaves e modelos. */
export function aiOptions(): AiOptions {
  const s = load()
  return { provider: s.summaryProvider, apiKey: getApiKey(), copilotToken: getCopilotToken(), models: s.summaryModels }
}
