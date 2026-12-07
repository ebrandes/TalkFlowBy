import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { ActivityEvent } from '../shared/types'

/** Linhas guardadas no arquivo; as mais antigas saem quando passa disso. */
export const MAX_EVENTS = 2_000

/**
 * Histórico do que o app viu e fez com as reuniões: microfone aberto, títulos das janelas,
 * chamada começou/terminou, gravação começou/parou e por quê, falhas. Fica só no computador
 * (`activity.jsonl` na pasta do app) e serve para entender por que uma reunião não foi gravada.
 */
export class ActivityLog {
  private write: Promise<void> = Promise.resolve()
  private count = -1

  constructor(
    private readonly file: string,
    private readonly now: () => Date = () => new Date()
  ) {}

  add(event: Omit<ActivityEvent, 'at'>): void {
    const line = JSON.stringify({ at: this.now().toISOString(), ...event }) + '\n'
    this.write = this.write.then(() => this.append(line)).catch(() => undefined)
  }

  /** Espera as gravações pendentes no arquivo (para testes e antes de ler). */
  flush(): Promise<void> {
    return this.write
  }

  private async append(line: string): Promise<void> {
    if (this.count < 0) {
      await mkdir(dirname(this.file), { recursive: true })
      this.count = (await this.readLines()).length
    }
    await appendFile(this.file, line, 'utf8')
    this.count++
    // Corta com folga, para não reescrever o arquivo a cada evento.
    if (this.count > MAX_EVENTS * 1.25) {
      const lines = (await this.readLines()).slice(-MAX_EVENTS)
      await writeFile(this.file, lines.join('\n') + '\n', 'utf8')
      this.count = lines.length
    }
  }

  private async readLines(): Promise<string[]> {
    const text = await readFile(this.file, 'utf8').catch(() => '')
    return text.split('\n').filter(Boolean)
  }

  /** Os eventos mais recentes primeiro. */
  async recent(limit = 300): Promise<ActivityEvent[]> {
    await this.flush()
    const out: ActivityEvent[] = []
    for (const line of (await this.readLines()).slice(-limit).reverse()) {
      try {
        out.push(JSON.parse(line) as ActivityEvent)
      } catch {
        // Linha cortada (o app caiu escrevendo): pula.
      }
    }
    return out
  }
}
