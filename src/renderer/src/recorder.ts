import type { Track } from '../../shared/types'
import type { StartExtra } from '../../shared/recording'
import { SilenceWatch } from './silence'
import { LiveInput } from './live-input'
import { defaultMicChanged } from '../../shared/devices'

const MIME = 'audio/webm;codecs=opus'
const SLICE_MS = 5_000

export interface RecorderOptions {
  /** Minutos sem som para parar sozinho; 0 desliga. */
  silenceMinutes: number
  onSilence: () => void
  /** Uma entrada caiu, voltou ou foi trocada pelo novo microfone padrão. */
  onInputEvent?: (track: Track, e: 'lost' | 'restored' | 'switched') => void
}

export interface RecorderStart {
  /** false quando o sistema não liberou o áudio da chamada; grava só o microfone. */
  systemAudio: boolean
}

/**
 * Grava duas trilhas separadas: microfone ("Você") e áudio do sistema ("Outros").
 * Os pedaços vão para o processo principal a cada 5 s, então uma queda do app perde no máximo isso.
 */
export class Recorder {
  private recorders: MediaRecorder[] = []
  private streams: MediaStream[] = []
  private pending: Promise<void>[] = []
  private silence = new SilenceWatch()
  private ctx: AudioContext | null = null
  private mic: LiveInput | null = null
  private system: LiveInput | null = null
  private onDeviceChange: (() => void) | null = null
  private deviceTimer: ReturnType<typeof setTimeout> | null = null
  private onInputEvent: NonNullable<RecorderOptions['onInputEvent']> = () => undefined

  get active(): boolean {
    return this.recorders.length > 0
  }

  async start(origin: string | undefined, opts: RecorderOptions, extra: StartExtra = {}): Promise<RecorderStart> {
    if (this.active) return { systemAudio: true }
    this.onInputEvent = opts.onInputEvent ?? (() => undefined)
    try {
      return await this.open(origin, opts, extra)
    } catch (err) {
      this.recorders.forEach((r) => r.state !== 'inactive' && r.stop())
      this.silence.stop()
      this.release()
      throw err
    }
  }

  private async open(origin: string | undefined, opts: RecorderOptions, extra: StartExtra): Promise<RecorderStart> {
    const ctx = await this.audioContext()

    const getMic = (): Promise<MediaStream> =>
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    const getSystem = async (): Promise<MediaStream> => {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 1 }, audio: true })
      display.getVideoTracks().forEach((t) => t.stop())
      const audio = display.getAudioTracks()[0]
      if (!audio || audio.readyState !== 'live') throw new Error('no-system-audio')
      return new MediaStream([audio])
    }

    let mic: MediaStream
    if (ctx) {
      this.mic = new LiveInput(ctx, getMic, (e) => this.onInputEvent('mic', e))
      await this.mic.open()
      mic = this.mic.out
    } else {
      mic = await getMic()
    }
    this.streams.push(mic)

    let systemAudio = false
    try {
      let sys: MediaStream
      if (ctx) {
        this.system = new LiveInput(ctx, getSystem, (e) => this.onInputEvent('system', e))
        await this.system.open()
        sys = this.system.out
      } else {
        sys = await getSystem()
      }
      this.streams.push(sys)
      systemAudio = true
    } catch {
      this.system?.stop()
      this.system = null
    }

    await window.talkflow.recording.begin(origin, extra)
    // As duas trilhas começam juntas e só depois da sessão aberta, para nenhum pedaço se perder.
    this.record(mic, 'mic')
    if (systemAudio) this.record(this.streams[1], 'system')
    this.silence.start(this.streams, opts.silenceMinutes * 60_000, opts.onSilence)
    this.watchDevices()
    return { systemAudio }
  }

  /**
   * As trilhas passam por um AudioContext para a fonte poder ser trocada no meio da gravação.
   * Se ele não estiver rodando (política de áudio do sistema), grava as trilhas direto, como antes.
   */
  private async audioContext(): Promise<AudioContext | null> {
    try {
      const ctx = new AudioContext({ sampleRate: 48_000 })
      if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 1_000))])
      if (ctx.state !== 'running') {
        void ctx.close()
        return null
      }
      this.ctx = ctx
      return ctx
    } catch {
      return null
    }
  }

  /** Fone conectado ou desconectado: se o microfone padrão mudou, passa a gravar o novo. */
  private watchDevices(): void {
    if (!this.mic) return
    const check = async (): Promise<void> => {
      const group = this.mic?.track?.getSettings().groupId
      const devices = await navigator.mediaDevices.enumerateDevices().catch(() => [])
      if (this.mic && defaultMicChanged(group, devices)) {
        await this.mic.swap()
        this.onInputEvent('mic', 'switched')
      }
    }
    this.onDeviceChange = () => {
      // Espera o sistema terminar de trocar o padrão antes de conferir.
      if (this.deviceTimer) clearTimeout(this.deviceTimer)
      this.deviceTimer = setTimeout(() => void check(), 1_500)
    }
    navigator.mediaDevices.addEventListener('devicechange', this.onDeviceChange)
  }

  private record(stream: MediaStream, track: Track): void {
    const rec = new MediaRecorder(stream, { mimeType: MIME, audioBitsPerSecond: 48_000 })
    rec.ondataavailable = (e) => {
      if (e.data.size === 0) return
      this.pending.push(e.data.arrayBuffer().then((buf) => window.talkflow.recording.chunk(track, buf)))
    }
    rec.start(SLICE_MS)
    this.recorders.push(rec)
  }

  get paused(): boolean {
    return this.recorders.some((r) => r.state === 'paused')
  }

  /** Pausa as duas trilhas juntas, para continuarem alinhadas no tempo. */
  async pause(): Promise<void> {
    if (!this.active || this.paused) return
    this.recorders.forEach((r) => r.state === 'recording' && r.pause())
    this.silence.setPaused(true)
    await window.talkflow.recording.setPaused(true)
  }

  async resume(): Promise<void> {
    if (!this.active || !this.paused) return
    this.recorders.forEach((r) => r.state === 'paused' && r.resume())
    this.silence.setPaused(false)
    await window.talkflow.recording.setPaused(false)
  }

  msSinceSound(): number {
    return this.silence.msSinceSound()
  }

  /** Solta microfone, áudio do sistema e o AudioContext. */
  private release(): void {
    if (this.onDeviceChange) navigator.mediaDevices.removeEventListener('devicechange', this.onDeviceChange)
    this.onDeviceChange = null
    if (this.deviceTimer) clearTimeout(this.deviceTimer)
    this.deviceTimer = null
    this.mic?.stop()
    this.system?.stop()
    this.mic = null
    this.system = null
    this.streams.forEach((s) => s.getTracks().forEach((t) => t.stop()))
    void this.ctx?.close()
    this.ctx = null
    this.recorders = []
    this.streams = []
    this.pending = []
  }

  /** Para tudo, espera os últimos pedaços chegarem e só então fecha a sessão. */
  async stop(): Promise<void> {
    this.silence.stop()
    const stopped = this.recorders.map(
      (r) =>
        new Promise<void>((resolve) => {
          if (r.state === 'inactive') return resolve()
          r.addEventListener('stop', () => resolve(), { once: true })
          r.stop()
        })
    )
    await Promise.all(stopped)
    await Promise.all(this.pending)
    this.release()
    await window.talkflow.recording.stop()
  }
}

export const recorder = new Recorder()
