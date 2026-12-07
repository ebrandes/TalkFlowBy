import { reconnectDelayMs } from '../../shared/devices'

/**
 * Uma entrada de áudio que não morre: o gravador grava `out`, que fica sempre de pé, e por
 * trás a fonte de verdade (microfone ou áudio do sistema) pode ser trocada. Se o fone é
 * desconectado ou o sistema troca o microfone padrão, a trilha original acaba; aqui ela é
 * reaberta e ligada no mesmo `out`, sem parar a gravação nem desalinhar as trilhas.
 */
export class LiveInput {
  private node: MediaStreamAudioSourceNode | null = null
  private stream: MediaStream | null = null
  private readonly dest: MediaStreamAudioDestinationNode
  private stopped = false
  private attempt = 0
  private retry: ReturnType<typeof setTimeout> | null = null
  private swapping: Promise<void> | null = null
  /** A trilha caiu e ainda não voltou. */
  private down = false

  constructor(
    private readonly ctx: AudioContext,
    private readonly acquire: () => Promise<MediaStream>,
    private readonly onEvent: (e: 'lost' | 'restored') => void = () => undefined
  ) {
    this.dest = ctx.createMediaStreamDestination()
  }

  /** O que o gravador grava. */
  get out(): MediaStream {
    return this.dest.stream
  }

  /** A trilha de verdade que está ligada agora (para saber de qual aparelho vem). */
  get track(): MediaStreamTrack | null {
    return this.stream?.getAudioTracks()[0] ?? null
  }

  /** Liga a primeira fonte. Erro aqui sobe: sem entrada nenhuma, não há o que gravar. */
  async open(): Promise<void> {
    this.attach(await this.acquire())
  }

  /** Troca a fonte por uma nova (microfone padrão mudou). */
  swap(): Promise<void> {
    if (this.stopped) return Promise.resolve()
    if (this.swapping) return this.swapping
    this.swapping = this.acquire()
      .then((s) => {
        if (this.stopped) return s.getTracks().forEach((t) => t.stop())
        this.attach(s)
      })
      .catch(() => this.scheduleRetry())
      .finally(() => (this.swapping = null))
    return this.swapping
  }

  private attach(stream: MediaStream): void {
    const old = this.stream
    const oldNode = this.node
    this.stream = stream
    this.node = this.ctx.createMediaStreamSource(stream)
    this.node.connect(this.dest)
    oldNode?.disconnect()
    old?.getTracks().forEach((t) => {
      t.onended = null
      t.stop()
    })
    const track = stream.getAudioTracks()[0]
    if (track) track.onended = () => this.lost()
    if (this.down) this.onEvent('restored')
    this.down = false
    this.attempt = 0
  }

  private lost(): void {
    if (this.stopped) return
    if (!this.down) this.onEvent('lost')
    this.down = true
    void this.swap()
  }

  private scheduleRetry(): void {
    if (this.stopped || this.retry) return
    const wait = reconnectDelayMs(this.attempt++)
    this.retry = setTimeout(() => {
      this.retry = null
      void this.swap()
    }, wait)
  }

  stop(): void {
    this.stopped = true
    if (this.retry) clearTimeout(this.retry)
    this.retry = null
    this.node?.disconnect()
    this.stream?.getTracks().forEach((t) => {
      t.onended = null
      t.stop()
    })
    this.dest.stream.getTracks().forEach((t) => t.stop())
    this.node = null
    this.stream = null
  }
}
