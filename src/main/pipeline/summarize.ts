import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { basename } from 'node:path'
import Anthropic from '@anthropic-ai/sdk'
import { SUMMARY_MODEL_DEFAULTS } from '../../shared/models'
import type { Summary, SummaryModels, SummaryProvider } from '../../shared/types'
import { claudePath, copilotPath } from '../setup/binaries'
import {
  SUMMARY_SCHEMA,
  SYSTEM_PROMPT,
  buildUserPrompt,
  extractJson,
  normalizeSummary
} from './summary-schema'

const DEFAULT_TIMEOUT_MESSAGE = 'The summary took too long and was cancelled.'
export const API_MODEL = SUMMARY_MODEL_DEFAULTS.api
/**
 * Quanto esperar o Claude Code: 4 minutos mais 1 por 25 mil caracteres de transcrição e
 * 10 segundos por imagem, até 15. Reuniões longas passavam dos 4 minutos fixos e perdiam o resumo.
 */
export function cliTimeoutMs(transcriptChars: number, images = 0): number {
  return Math.min(15 * 60_000, 4 * 60_000 + Math.ceil(transcriptChars / 25_000) * 60_000 + images * 10_000)
}

/** Caminho escolhido para falar com o modelo: serve ao resumo e à pesquisa inteligente. */
export interface AiOptions {
  provider: SummaryProvider
  apiKey?: string | null
  /** Token do GitHub para o Copilot CLI; sem ele vale o login que o `copilot` já tem. */
  copilotToken?: string | null
  /** Modelo de cada caminho; vazio ou ausente usa o padrão. */
  models?: Partial<SummaryModels>
}

export type SummarizeOptions = AiOptions

export const claudeModel = (o: AiOptions): string => o.models?.claude || SUMMARY_MODEL_DEFAULTS.claude
export const apiModel = (o: AiOptions): string => o.models?.api || SUMMARY_MODEL_DEFAULTS.api

/** Captura de tela que acompanha a transcrição; o rótulo é o mesmo marcado no texto. */
export interface SummaryImage {
  label: string
  jpeg: Buffer
}

/** Texto do pedido seguido das imagens, cada uma com o rótulo antes. */
function contentBlocks(text: string, images: SummaryImage[]): unknown[] {
  const blocks: unknown[] = [{ type: 'text', text }]
  for (const img of images) {
    blocks.push({ type: 'text', text: `[${img.label}]` })
    blocks.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img.jpeg.toString('base64') } })
  }
  return blocks
}

/** Usa a assinatura pelo Claude Code (`claude -p`), com o mínimo de contexto possível. */
export async function summarizeWithCli(transcript: string, claudePath: string, images: SummaryImage[] = [], model: string = SUMMARY_MODEL_DEFAULTS.claude): Promise<Summary> {
  if (images.length) return summarizeWithCliImages(transcript, claudePath, images, model)
  const args = [
    '-p', buildUserPrompt('(the transcript arrives on standard input)'),
    '--model', model,
    '--output-format', 'json',
    ...commonCliArgs()
  ]
  const stdout = await run(claudePath, args, transcript, cliTimeoutMs(transcript.length))
  const out = JSON.parse(stdout) as { is_error?: boolean; result?: string; structured_output?: unknown }
  if (out.is_error) throw new Error(`Claude Code returned an error: ${out.result ?? 'no detail'}`)
  return normalizeSummary(out.structured_output ?? extractJson(out.result ?? ''))
}

/** Sem ferramentas, sem configurações nem histórico do usuário: só o resumo. */
function commonCliArgs(): string[] {
  return [...isolatedCliArgs(SYSTEM_PROMPT), '--json-schema', JSON.stringify(SUMMARY_SCHEMA)]
}

/** Claude Code isolado: sem ferramentas, hooks, MCP nem histórico, só com o prompt de sistema dado. */
export function isolatedCliArgs(systemPrompt: string): string[] {
  return [
    '--tools', '',
    '--system-prompt', systemPrompt,
    '--no-session-persistence',
    '--setting-sources', '',
    '--settings', JSON.stringify({ disableAllHooks: true }),
    '--strict-mcp-config',
    '--disable-slash-commands'
  ]
}

/**
 * Com capturas de tela: a mensagem vai como JSON pela entrada (`--input-format stream-json`),
 * que aceita imagens, e a resposta chega em linhas; a última com `"type":"result"` é o resumo.
 */
async function summarizeWithCliImages(transcript: string, claudePath: string, images: SummaryImage[], model: string): Promise<Summary> {
  const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--model', model, ...commonCliArgs()]
  const message = { type: 'user', message: { role: 'user', content: contentBlocks(buildUserPrompt(transcript, images.length), images) } }
  const stdout = await run(claudePath, args, `${JSON.stringify(message)}\n`, cliTimeoutMs(transcript.length, images.length))
  return parseStreamResult(stdout)
}

/** Acha a linha de resultado na saída em linhas do Claude Code. */
export function parseStreamResult(stdout: string): Summary {
  const lines = stdout.split(/\r?\n/).filter((l) => l.includes('"type":"result"'))
  const last = lines[lines.length - 1]
  if (!last) throw new Error('Claude Code did not return a result.')
  const out = JSON.parse(last) as { is_error?: boolean; result?: string; structured_output?: unknown }
  if (out.is_error) throw new Error(`Claude Code returned an error: ${out.result ?? 'no detail'}`)
  return normalizeSummary(out.structured_output ?? extractJson(out.result ?? ''))
}

/** Usa a chave de API, forçando a resposta pelo formato do esquema. */
export async function summarizeWithApi(transcript: string, apiKey: string, images: SummaryImage[] = [], model: string = API_MODEL): Promise<Summary> {
  const client = new Anthropic({ apiKey })
  const msg = await client.messages.create({
    model,
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    tools: [{ name: 'registrar_resumo', description: 'Registra o resumo da reunião.', input_schema: SUMMARY_SCHEMA as never }],
    tool_choice: { type: 'tool', name: 'registrar_resumo' },
    messages: [{ role: 'user', content: images.length ? (contentBlocks(buildUserPrompt(transcript, images.length), images) as never) : buildUserPrompt(transcript) }]
  })
  const block = msg.content.find((b) => b.type === 'tool_use')
  if (!block || block.type !== 'tool_use') throw new Error('The API did not return a summary.')
  return normalizeSummary(block.input)
}

/**
 * Argumentos do Copilot CLI para uma chamada só de texto: sem cor nem estatísticas, sem instruções
 * do repositório nem servidores MCP, sem perguntar nada. Como nenhuma ferramenta é liberada, o modo
 * não interativo nega qualquer uso de ferramenta. O pedido vai pela entrada padrão (cabe mais que um argumento).
 */
export function copilotArgs(model: string): string[] {
  const args = ['-s', '--no-color', '--no-auto-update', '--no-ask-user', '--no-custom-instructions', '--disable-builtin-mcps']
  if (model) args.push('--model', model)
  return args
}

/** Variáveis do ambiente do Copilot CLI: o token escolhido vence o login guardado pelo `copilot`. */
export function copilotEnv(token?: string | null): NodeJS.ProcessEnv {
  return token ? { ...process.env, COPILOT_GITHUB_TOKEN: token } : process.env
}

/** Roda o Copilot CLI com o pedido inteiro na entrada e devolve o texto da resposta. */
export async function askCopilot(prompt: string, opts: AiOptions, timeoutMs: number, timeoutMessage?: string): Promise<string> {
  const exe = await copilotPath()
  if (!exe) throw new Error('GitHub Copilot CLI was not found on this computer.')
  let out: string
  try {
    out = await run(exe, copilotArgs(opts.models?.copilot ?? ''), prompt, timeoutMs, timeoutMessage, copilotEnv(opts.copilotToken))
  } catch (err) {
    const msg = (err as Error).message
    // Tempo esgotado segue com a mensagem própria; o resto vira "falhou: motivo", com o texto do próprio Copilot.
    throw new Error(msg === (timeoutMessage ?? DEFAULT_TIMEOUT_MESSAGE) ? msg : `GitHub Copilot CLI failed: ${msg}`, { cause: err })
  }
  const text = out.trim()
  if (!text) throw new Error('GitHub Copilot CLI returned an empty answer.')
  return text
}

/** O Copilot CLI não tem prompt de sistema nem formato forçado: tudo vai no texto, pedindo só o JSON. */
export function copilotSummaryPrompt(transcript: string): string {
  return [
    SYSTEM_PROMPT,
    '',
    'Reply with ONLY one JSON object, with no code fences and no other text, that follows this JSON Schema:',
    JSON.stringify(SUMMARY_SCHEMA),
    '',
    buildUserPrompt(transcript)
  ].join('\n')
}

export async function summarizeWithCopilot(transcript: string, opts: AiOptions): Promise<Summary> {
  const text = await askCopilot(copilotSummaryPrompt(transcript), opts, cliTimeoutMs(transcript.length))
  return normalizeSummary(extractJson(text))
}

/** Escolhe o caminho: Copilot só quando pedido; senão a assinatura primeiro (se houver Claude Code), chave como reserva. */
export async function summarize(transcript: string, opts: SummarizeOptions, images: SummaryImage[] = []): Promise<Summary> {
  // O Copilot CLI não recebe as capturas de tela: o resumo sai só do texto.
  if (opts.provider === 'copilot') return summarizeWithCopilot(transcript, opts)
  const claude = opts.provider === 'api' ? null : await claudePath()
  const errors: string[] = []
  if (claude) {
    try {
      return await withoutImagesOnFailure(images, (imgs) => summarizeWithCli(transcript, claude, imgs, claudeModel(opts)))
    } catch (err) {
      errors.push((err as Error).message)
    }
  } else if (opts.provider === 'claude-cli') {
    errors.push('Claude Code was not found on this computer.')
  }
  if (opts.provider !== 'claude-cli' && opts.apiKey) return withoutImagesOnFailure(images, (imgs) => summarizeWithApi(transcript, opts.apiKey!, imgs, apiModel(opts)))
  if (!opts.apiKey && opts.provider !== 'claude-cli') errors.push('No API key saved.')
  throw new Error(errors.join(' '))
}

/** Imagens ajudam, mas não podem custar o resumo: se der erro com elas, tenta só com o texto. */
async function withoutImagesOnFailure(images: SummaryImage[], call: (imgs: SummaryImage[]) => Promise<Summary>): Promise<Summary> {
  if (images.length === 0) return call([])
  try {
    return await call(images)
  } catch {
    return call([])
  }
}

export function run(cmd: string, args: string[], input: string, timeoutMs: number, timeoutMessage = DEFAULT_TIMEOUT_MESSAGE, env: NodeJS.ProcessEnv = process.env): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd: tmpdir(), env, windowsHide: true })
    let out = ''
    let err = ''
    const timer = setTimeout(() => {
      child.kill()
      reject(new Error(timeoutMessage))
    }, timeoutMs)
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (err += d))
    child.on('error', (e) => {
      clearTimeout(timer)
      reject(e)
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code === 0) resolve(out)
      else reject(new Error(err.trim() || out.trim() || `${basename(cmd)} exited with code ${code}`))
    })
    child.stdin.end(input)
  })
}
