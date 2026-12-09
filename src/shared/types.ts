// Tipos compartilhados entre o processo principal, o preload e a janela.

export type Speaker = 'Você' | 'Outros'

/** Trecho transcrito de uma trilha, em segundos desde o início da gravação. */
export interface Segment {
  speaker: Speaker
  /** Voz dentro de "Outros" (1, 2, 3…), quando o app separou quem falou. */
  voice?: number
  /** Nome da pessoa, quando o app reconheceu a voz de uma reunião anterior. */
  name?: string
  start: number
  end: number
  text: string
}

/** Turno de fala: segmentos seguidos da mesma pessoa agrupados num parágrafo. */
export interface Turn {
  speaker: Speaker
  voice?: number
  name?: string
  start: number
  text: string
}

export interface Topic {
  titulo: string
  pontos: string[]
}

export interface Task {
  tarefa: string
  responsavel?: string
}

/** Fluxo de trabalho descrito na reunião, quando houver. */
export interface Flow {
  titulo: string
  passos: { id: string; rotulo: string }[]
  ligacoes: { de: string; para: string; rotulo?: string }[]
}

/** O que o Haiku devolve. O markdown é montado em código a partir disto. */
export interface Summary {
  assunto: string
  resumo: string
  topicos: Topic[]
  decisoes: string[]
  tarefas: Task[]
  fluxo?: Flow | null
}

export interface MeetingMeta {
  startedAt: Date
  durationSec: number
  origin?: string
  /** Nome da reunião visto na janela do Teams ou na aba do Meet. */
  title?: string
  /** Começou sozinha, pela detecção da reunião. */
  auto?: boolean
}

export type NodeKind = 'folder' | 'file'

export interface LibraryNode {
  kind: NodeKind
  name: string
  /** Caminho relativo à pasta raiz, com `/`. */
  path: string
  modifiedAt?: number
  /** Tags do cabeçalho da nota (`tags: [a, b]`). */
  tags?: string[]
  children?: LibraryNode[]
}

export type SummaryProvider = 'auto' | 'claude-cli' | 'api' | 'copilot'

/** Modelo que a conta do Copilot pode usar. */
export interface CopilotModel {
  id: string
  name: string
}

/** Resposta da lista de modelos: a lista, ou o motivo de não ter vindo (`no-token`, `unauthorized`, `empty`, `offline`…). */
export type CopilotModelsResult = { ok: true; models: CopilotModel[] } | { ok: false; reason: string }

/** Modelo escolhido para cada caminho do resumo; texto vazio = padrão. */
export interface SummaryModels {
  /** Apelido ou nome do modelo no Claude Code (`haiku`, `sonnet`, `opus`…). */
  claude: string
  /** Nome do modelo na API da Anthropic. */
  api: string
  /** Nome do modelo no Copilot CLI (`claude-haiku-4.5`, `gpt-5-mini`…). */
  copilot: string
}

export type UiLang = 'en' | 'pt'

export interface Folders {
  meetings: string
  notes: string
}

export interface Settings {
  rootDir: string
  uiLanguage: UiLang
  /** Nomes das pastas, fixados na primeira abertura para não mudar de lugar depois. */
  folders: Folders
  language: string
  summaryProvider: SummaryProvider
  hasApiKey: boolean
  /** Dias que o áudio fica guardado depois da nota pronta: 0 apaga na hora, -1 guarda para sempre. */
  audioDays: number
  /** Token do GitHub para o Copilot CLI guardado no cofre; sem ele vale o login do próprio `copilot`. */
  hasCopilotToken: boolean
  /** Modelo de cada caminho; vazio usa o padrão (Claude Haiku). */
  summaryModels: SummaryModels
  /** Transcrever durante a reunião, para a nota ficar pronta logo depois do fim. */
  liveTranscription: boolean
  /** Fala "sua reunião está sendo gravada" ao começar e "foi encerrada" ao terminar. */
  announceRecording: boolean
  detectMeetings: boolean
  /** Ao detectar uma reunião, grava sem perguntar. */
  autoRecord: boolean
  /** Modelo do Whisper: melhor, equilibrado ou mais rápido. */
  transcriptionQuality: import('./models').TranscriptionQuality
  /** Desenhar o fluxo no fim da nota quando a reunião descreve um processo. */
  drawFlows: boolean
  /** Separar as vozes de "Outros" (Outros 1, Outros 2…), no próprio computador. */
  separateVoices: boolean
  /** Minutos sem som para parar a gravação sozinha; 0 desliga. */
  silenceStopMinutes: number
  mutedApps: string[]
  /** Procurar versão nova no GitHub. */
  checkUpdates: boolean
  openAtLogin: boolean
  /** Notas fixadas no topo da lista (caminhos relativos). */
  pinned: string[]
  /** Endereço do repositório Git para sincronizar as notas entre computadores; vazio desliga. */
  syncRemote: string
  /** Última versão cujas novidades a pessoa já viu (ausente antes da 0.6.0). */
  lastSeenVersion?: string
}

export type SyncState = 'off' | 'idle' | 'syncing' | 'error'

export interface SyncStatus {
  state: SyncState
  /** Última sincronização que deu certo, em ISO. */
  lastSync?: string
  /** Código do erro (`auth`, `offline`, `not-found`, `git-missing`) ou o texto do Git. */
  error?: string
  /** Conflitos da última rodada: a versão do outro computador ficou ao lado. */
  conflicts?: number
  /** Pasta do backup feito antes da primeira sincronização. */
  backup?: string
}

export type PipelineStage =
  | 'idle'
  | 'recording'
  | 'converting'
  | 'transcribing'
  | 'voices'
  | 'summarizing'
  | 'saving'
  | 'done'
  | 'error'

export interface PipelineStatus {
  stage: PipelineStage
  /** 0 a 1 quando a etapa informa progresso. */
  progress?: number
  message?: string
  /** Caminho relativo da nota criada, quando `stage` é `done`. */
  notePath?: string
  /** Qual gravação está sendo processada, por exemplo "17 nov 14:30". */
  meeting?: string
  /** Quantas gravações esperam na fila depois desta. */
  queued?: number
}

export interface DetectedMeeting {
  appId: string
  appName: string
}

export interface ModelStatus {
  ready: boolean
  path?: string
  downloading?: boolean
  progress?: number
  error?: string
}

export type Track = 'mic' | 'system'

/** Gravação que deu erro ao virar nota; o áudio continua guardado. */
export interface FailedRecording {
  id: string
  startedAt: string
  durationSec: number
  error: string
  attempts: number
}

/** Resposta da pesquisa inteligente (pergunta em linguagem natural respondida pelo Haiku). */
export interface AskResult {
  /** Resposta em Markdown, com citações como [1] apontando para `notes`. */
  answer: string
  /** Notas enviadas ao modelo, na ordem dos números citados (a primeira é [1]). */
  notes: string[]
  /** Notas que a resposta citou, sem repetir. */
  sources: string[]
  /** Notas deixadas de fora por não caberem. */
  omitted: number
  /** Notas enviadas só com o resumo, sem a transcrição. */
  trimmed: number
}

/** Tipos de evento do histórico de detecção (Configurações → Histórico). */
export type ActivityKind =
  | 'signals'
  | 'call-start'
  | 'call-end'
  | 'call-switch'
  | 'rec-start'
  | 'rec-stop'
  | 'rec-retry'
  | 'rec-failed'
  | 'input'
  | 'recovered'
  | 'suspend'
  | 'resume'
  | 'audio-pruned'

/** Uma linha do histórico de detecção. */
export interface ActivityEvent {
  at: string
  kind: ActivityKind
  /** Nome do app da reunião (Teams, Chrome…). */
  app?: string
  /** Nome da reunião visto na janela. */
  title?: string
  /** Apps com o microfone aberto agora (eventos `signals`). */
  apps?: string[]
  /** Títulos de janelas de reunião vistos agora (eventos `signals`, só no Windows). */
  windows?: string[]
  /** Por que aconteceu: `meeting`, `silence`, `crashed`, `stalled`, `lost`, `restored`… */
  reason?: string
  /** Texto livre: mensagem de erro, trilha. */
  detail?: string
  seconds?: number
  count?: number
}
