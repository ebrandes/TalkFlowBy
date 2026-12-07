// Separação de vozes com o sherpa-onnx, no próprio computador (sem internet e sem custo).
// Roda fora da janela (num processo à parte), porque o cálculo trava a thread enquanto dura.
import { createRequire } from 'node:module'
import type { VoiceTurn } from './assign'

export interface DiarizeJob {
  wav: string
  segmentation: string
  embedding: string
  threads: number
}

interface SherpaSegment {
  start: number
  end: number
  speaker: number
}

interface EmbeddingStream {
  acceptWaveform: (obj: { samples: Float32Array; sampleRate: number }) => void
  inputFinished: () => void
}

interface Sherpa {
  readWave: (file: string, enableExternalBuffer?: boolean) => { samples: Float32Array; sampleRate: number }
  OfflineSpeakerDiarization: new (config: unknown) => { sampleRate: number; process: (samples: Float32Array) => SherpaSegment[] }
  SpeakerEmbeddingExtractor: new (config: unknown) => {
    createStream: () => EmbeddingStream
    isReady: (s: EmbeddingStream) => boolean
    compute: (s: EmbeddingStream, enableExternalBuffer?: boolean) => Float32Array
  }
}

export interface DiarizeResult {
  turns: VoiceTurn[]
  /** Impressão de cada voz (número da separação → vetor), para reconhecer a pessoa depois. */
  prints: Record<number, number[]>
}

/** Até um minuto de fala de cada voz basta para a impressão; trechos curtos demais atrapalham. */
const PRINT_MAX_SEC = 60
const PRINT_MIN_PIECE_SEC = 1

/** Junta a fala de uma voz (trechos mais longos primeiro) para tirar a impressão dela. */
export function speakerSamples(samples: Float32Array, rate: number, turns: VoiceTurn[], speaker: number): Float32Array {
  const pieces = turns
    .filter((t) => t.speaker === speaker && t.end - t.start >= PRINT_MIN_PIECE_SEC)
    .sort((a, b) => b.end - b.start - (a.end - a.start))
  const parts: Float32Array[] = []
  let total = 0
  for (const p of pieces) {
    if (total >= PRINT_MAX_SEC * rate) break
    const from = Math.max(0, Math.floor(p.start * rate))
    const to = Math.min(samples.length, Math.floor(p.end * rate), from + PRINT_MAX_SEC * rate - total)
    if (to <= from) continue
    parts.push(samples.subarray(from, to))
    total += to - from
  }
  const out = new Float32Array(total)
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

/** Quão parecidas duas vozes precisam ser para contar como a mesma pessoa (menor junta menos). */
export const CLUSTER_THRESHOLD = 0.5

export function diarizeFile(job: DiarizeJob): DiarizeResult {
  const sherpa = createRequire(import.meta.url)('sherpa-onnx-node') as Sherpa
  const sd = new sherpa.OfflineSpeakerDiarization({
    segmentation: { pyannote: { model: job.segmentation }, numThreads: job.threads },
    embedding: { model: job.embedding, numThreads: job.threads },
    clustering: { numClusters: -1, threshold: CLUSTER_THRESHOLD },
    minDurationOn: 0.3,
    minDurationOff: 0.5
  })
  // Electron não aceita buffers externos (cage de memória do V8): pede uma cópia.
  const wave = sherpa.readWave(job.wav, false)
  if (wave.sampleRate !== sd.sampleRate) throw new Error(`Áudio em ${wave.sampleRate} Hz; a separação espera ${sd.sampleRate} Hz.`)
  const turns = sd.process(wave.samples).map((s) => ({ start: s.start, end: s.end, speaker: s.speaker }))
  let prints: Record<number, number[]> = {}
  try {
    prints = voicePrints(sherpa, job, wave.samples, wave.sampleRate, turns)
  } catch {
    // Sem impressões a separação continua valendo; só não reconhece ninguém.
  }
  return { turns, prints }
}

function voicePrints(sherpa: Sherpa, job: DiarizeJob, samples: Float32Array, rate: number, turns: VoiceTurn[]): Record<number, number[]> {
  const extractor = new sherpa.SpeakerEmbeddingExtractor({ model: job.embedding, numThreads: job.threads })
  const out: Record<number, number[]> = {}
  for (const speaker of new Set(turns.map((t) => t.speaker))) {
    const voice = speakerSamples(samples, rate, turns, speaker)
    if (voice.length < 2 * rate) continue
    const stream = extractor.createStream()
    stream.acceptWaveform({ samples: voice, sampleRate: rate })
    stream.inputFinished()
    if (!extractor.isReady(stream)) continue
    out[speaker] = Array.from(extractor.compute(stream, false), (x) => Math.round(x * 1e5) / 1e5)
  }
  return out
}
