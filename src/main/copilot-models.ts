import { execFile } from 'node:child_process'
import type { CopilotModel } from '../shared/types'
import { findExecutable } from './setup/binaries'

const ENDPOINT = 'https://api.githubcopilot.com/models'
const TIMEOUT_MS = 15_000

/** Modelos de conversa que a conta pode usar: tira embeddings, "decisions" e os desligados pela política da conta/organização. */
export function parseCopilotModels(json: unknown): CopilotModel[] {
  const data = (json as { data?: unknown } | null)?.data
  if (!Array.isArray(data)) return []
  const seen = new Set<string>()
  const out: CopilotModel[] = []
  for (const raw of data) {
    const m = (raw ?? {}) as { id?: unknown; name?: unknown; capabilities?: { type?: unknown }; policy?: { state?: unknown } | null }
    if (typeof m.id !== 'string' || seen.has(m.id)) continue
    if (m.capabilities?.type !== 'chat') continue
    if (m.policy?.state === 'disabled') continue
    seen.add(m.id)
    out.push({ id: m.id, name: typeof m.name === 'string' && m.name ? m.name : m.id })
  }
  return out.sort((a, b) => a.id.localeCompare(b.id))
}

/** O token do GitHub CLI (`gh auth token`), se ele estiver instalado e logado: é aceito pelo Copilot. */
async function ghToken(): Promise<string | null> {
  const gh = await findExecutable('gh')
  if (!gh) return null
  return new Promise((resolve) => {
    execFile(gh, ['auth', 'token'], { windowsHide: true, timeout: 5_000 }, (err, stdout) => resolve(err ? null : stdout.trim() || null))
  })
}

/** Primeiro token que existir: o salvo no app, o do ambiente (como o próprio Copilot CLI) ou o do `gh`. */
export async function copilotListingToken(saved: string | null): Promise<string | null> {
  return saved || process.env.COPILOT_GITHUB_TOKEN || process.env.GH_TOKEN || process.env.GITHUB_TOKEN || (await ghToken())
}

/**
 * Pergunta ao Copilot quais modelos a conta tem. O login feito só com `copilot login` fica no cofre
 * do sistema, onde o app não lê: sem token salvo, usa o do ambiente ou o do `gh`.
 * Erros: `no-token` (nada para autenticar) ou o texto do problema.
 */
export async function listCopilotModels(saved: string | null): Promise<CopilotModel[]> {
  const token = await copilotListingToken(saved)
  if (!token) throw new Error('no-token')
  const res = await fetch(ENDPOINT, {
    headers: { Authorization: `Bearer ${token}`, 'Copilot-Integration-Id': 'copilot-developer-cli' },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  })
  if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? 'unauthorized' : `http-${res.status}`)
  const models = parseCopilotModels(await res.json())
  if (models.length === 0) throw new Error('empty')
  return models
}
