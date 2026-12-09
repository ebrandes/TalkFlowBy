import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanModel } from '../src/shared/models'
import { copilotArgs, copilotEnv, copilotSummaryPrompt, summarize } from '../src/main/pipeline/summarize'
import { friendlyError } from '../src/main/errors'
import { copilotPath } from '../src/main/setup/binaries'
import { en } from '../src/shared/i18n/en'

describe('nome de modelo', () => {
  it('aceita nomes comuns e recusa o que viraria opção da linha de comando', () => {
    expect(cleanModel(' claude-haiku-4.5 ')).toBe('claude-haiku-4.5')
    expect(cleanModel('gpt-5-mini')).toBe('gpt-5-mini')
    expect(cleanModel('claude-opus-5-5[1m]')).toBe('claude-opus-5-5[1m]')
    expect(cleanModel('--allow-all')).toBe('')
    expect(cleanModel('a b')).toBe('')
    expect(cleanModel('')).toBe('')
    expect(cleanModel(42)).toBe('')
  })
})

describe('Copilot CLI: chamada', () => {
  it('sem ferramentas, sem instruções do repositório e com o modelo escolhido', () => {
    const args = copilotArgs('gpt-5-mini')
    expect(args).toEqual(expect.arrayContaining(['-s', '--no-custom-instructions', '--disable-builtin-mcps', '--no-ask-user']))
    expect(args.join(' ')).toContain('--model gpt-5-mini')
    expect(args.join(' ')).not.toMatch(/allow-all|allow-tool|yolo/)
    expect(copilotArgs('')).not.toContain('--model')
  })

  it('o token escolhido vai pelo ambiente, nunca pela linha de comando', () => {
    expect(copilotEnv('github_pat_abc').COPILOT_GITHUB_TOKEN).toBe('github_pat_abc')
    expect(copilotArgs('x').join(' ')).not.toContain('github_pat')
    expect(copilotEnv(null)).toBe(process.env)
  })

  it('o pedido leva o esquema e a transcrição', () => {
    const p = copilotSummaryPrompt('Oi, tudo bem?')
    expect(p).toContain('JSON Schema')
    expect(p).toContain('"assunto"')
    expect(p).toContain('Oi, tudo bem?')
  })

  it('erro do Copilot vira frase com o motivo; falta do programa diz como instalar', () => {
    expect(friendlyError(new Error('GitHub Copilot CLI failed: Model "x" is not available.'), en.errors)).toContain('Model "x" is not available.')
    expect(friendlyError(new Error('GitHub Copilot CLI was not found on this computer.'), en.errors)).toBe(en.errors.noCopilot)
  })
})

describe.runIf(process.platform === 'win32')('Copilot CLI instalado pelo npm (Windows)', () => {
  const oldPath = process.env.PATH
  let root = ''
  afterEach(async () => {
    process.env.PATH = oldPath
    if (root) await rm(root, { recursive: true, force: true })
  })

  it('acha o copilot.exe dentro do pacote da plataforma', async () => {
    root = await mkdtemp(join(tmpdir(), 'tfb-copilot-'))
    const dir = join(root, 'npm')
    const exeDir = join(dir, 'node_modules', '@github', `copilot-win32-${process.arch === 'arm64' ? 'arm64' : 'x64'}`)
    await mkdir(exeDir, { recursive: true })
    await writeFile(join(dir, 'copilot.cmd'), '')
    await writeFile(join(exeDir, 'copilot.exe'), '')
    process.env.PATH = dir
    expect(await copilotPath()).toBe(join(exeDir, 'copilot.exe'))
  })
})

describe('Copilot CLI: resumo de ponta a ponta com um programa de mentira', () => {
  const oldPath = process.env.PATH
  let root = ''
  afterEach(async () => {
    process.env.PATH = oldPath
    if (root) await rm(root, { recursive: true, force: true })
  })

  // Um script sem extensão não roda direto no Windows; lá vale o teste do .exe acima.
  it.skipIf(process.platform === 'win32')('manda o pedido pela entrada e lê o JSON da resposta', async () => {
    root = await mkdtemp(join(tmpdir(), 'tfb-fakecopilot-'))
    const js = join(root, 'fake.js')
    await writeFile(
      js,
      `let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const ok=d.includes('minha transcricao')&&process.argv.includes('--model')&&process.env.COPILOT_GITHUB_TOKEN==='tok';process.stdout.write('\`\`\`json\\n'+JSON.stringify({assunto:ok?'Recebido':'Faltou',resumo:'r',topicos:[],decisoes:[],tarefas:[]})+'\\n\`\`\`')})`
    )
    await writeFile(join(root, 'copilot'), `#!/bin/sh\nexec "${process.execPath}" "${js}" "$@"\n`)
    await chmod(join(root, 'copilot'), 0o755)
    process.env.PATH = [root, oldPath].join(delimiter)
    const out = await summarize('minha transcricao', { provider: 'copilot', copilotToken: 'tok', models: { copilot: 'gpt-5-mini' } })
    expect(out.assunto).toBe('Recebido')
  })
})

describe('Copilot CLI: modelos da conta', () => {
  it('fica com os de conversa que a conta pode usar', async () => {
    const { parseCopilotModels } = await import('../src/main/copilot-models')
    const json = {
      data: [
        { id: 'gpt-4.1', name: 'GPT-4.1', capabilities: { type: 'chat' }, policy: { state: 'enabled' } },
        { id: 'claude-haiku-4.5', name: 'Claude Haiku 4.5', capabilities: { type: 'chat' } },
        { id: 'claude-opus-5', name: 'Claude Opus 5', capabilities: { type: 'chat' }, policy: { state: 'disabled' } },
        { id: 'text-embedding-3-small', capabilities: { type: 'embeddings' } },
        { id: 'gpt-6-luna-decisions', capabilities: { type: 'decisions' } },
        { id: 'gpt-4.1', name: 'repetido', capabilities: { type: 'chat' } }
      ]
    }
    expect(parseCopilotModels(json).map((m) => m.id)).toEqual(['claude-haiku-4.5', 'gpt-4.1'])
    expect(parseCopilotModels({})).toEqual([])
    expect(parseCopilotModels(null)).toEqual([])
  })
})
