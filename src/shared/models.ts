/** Níveis de qualidade da transcrição: modelo do Whisper e modo de decodificação. */
export type TranscriptionQuality = 'best' | 'balanced' | 'fast'

export interface WhisperModel {
  name: string
  file: string
  sizeMb: number
  /** Decodificação simples (uma hipótese por vez): bem mais rápida, quase sem perda nos modelos menores. */
  greedy: boolean
}

export const WHISPER_MODELS: Record<TranscriptionQuality, WhisperModel> = {
  best: { name: 'Whisper large-v3-turbo', file: 'ggml-large-v3-turbo-q5_0.bin', sizeMb: 574, greedy: false },
  balanced: { name: 'Whisper small', file: 'ggml-small-q5_1.bin', sizeMb: 190, greedy: true },
  fast: { name: 'Whisper base', file: 'ggml-base-q5_1.bin', sizeMb: 60, greedy: true }
}

/**
 * Mac com chip Apple usa a placa de vídeo e roda o modelo grande rápido.
 * Windows e Mac Intel transcrevem no processador: o equilibrado é ~4x mais rápido.
 */
export function defaultQuality(platform: string, arch: string): TranscriptionQuality {
  return platform === 'darwin' && arch === 'arm64' ? 'best' : 'balanced'
}

/** Padrão e sugestões de modelo para o resumo, por caminho. O campo aceita qualquer outro nome. */
export const SUMMARY_MODEL_DEFAULTS = { claude: 'haiku', api: 'claude-haiku-5-5', copilot: '' } as const
export const SUMMARY_MODEL_OPTIONS = {
  claude: ['haiku', 'sonnet', 'opus'],
  api: ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'],
  copilot: ['auto', 'claude-haiku-4.5', 'claude-sonnet-4.5', 'gpt-5-mini', 'gpt-5.1']
} as const

/**
 * Nome de modelo aceito: letras, números e `. _ - : / [ ]`, sem começar com hífen (não pode virar
 * opção da linha de comando). Texto inválido ou vazio volta como '' (padrão).
 */
export function cleanModel(raw: unknown): string {
  const v = typeof raw === 'string' ? raw.trim() : ''
  return /^[A-Za-z0-9][\w.:/[\]-]{0,79}$/.test(v) ? v : ''
}
