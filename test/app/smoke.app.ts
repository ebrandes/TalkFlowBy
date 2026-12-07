// Abre o TalkFlowBy compilado, com uma pasta de dados vazia, e confere o básico de ponta a ponta.
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { _electron as electron, type ElectronApplication, type Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Settings } from '../../src/shared/types'

/** O que a página expõe (`window.talkflow`), do jeito que o teste usa. */
type Bridge = { talkflow: { settings: { get: () => Promise<Settings> } } & Record<string, unknown> }

const require = createRequire(import.meta.url)
const root = resolve(__dirname, '..', '..')
const home = mkdtempSync(join(tmpdir(), 'tfb-app-'))
const notes = join(home, 'notes')

let app: ElectronApplication
let win: Page
const errors: string[] = []

beforeAll(async () => {
  app = await electron.launch({
    executablePath: require('electron') as unknown as string,
    args: [root, `--user-data-dir=${join(home, 'data')}`, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])],
    env: { ...process.env, TALKFLOWBY_ROOT: notes }
  })
  win = await app.firstWindow()
  win.on('pageerror', (e) => errors.push(e.message))
  win.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await win.waitForSelector('.rail', { timeout: 30_000 })
})

afterAll(async () => {
  await app?.close()
})

describe('app aberto', () => {
  it('carrega a janela com a ponte para o processo principal (sandbox ligado)', async () => {
    const keys = await win.evaluate(() => Object.keys((window as unknown as Bridge).talkflow))
    expect(keys).toEqual(expect.arrayContaining(['library', 'recording', 'settings', 'failed']))
    expect(await win.evaluate(() => (window as unknown as { require?: unknown }).require)).toBeUndefined()
  })

  it('cria uma nota pelo atalho e salva o texto no disco', async () => {
    const mod = process.platform === 'darwin' ? 'Meta' : 'Control'
    await win.keyboard.press(`${mod}+KeyN`)
    await win.waitForSelector('.milkdown .ProseMirror')
    await win.click('.milkdown .ProseMirror')
    await win.keyboard.press(`${mod}+KeyA`)
    await win.keyboard.type('Nota do teste de fumaça')
    await win.waitForTimeout(1500)
    const settings = await win.evaluate(() => (window as unknown as Bridge).talkflow.settings.get())
    const dir = join(settings.rootDir, settings.folders.notes)
    const file = readdirSync(dir).find((f) => f.endsWith('.md'))
    expect(file).toBeDefined()
    expect(readFileSync(join(dir, file!), 'utf8')).toContain('Nota do teste de fumaça')
  })

  it('marca a nota com uma tag e filtra a lista por ela', async () => {
    await win.click('.tag-add')
    await win.keyboard.type('fumaça')
    await win.keyboard.press('Enter')
    await win.waitForSelector('.tag-bar .tag-chip')
    const settings = await win.evaluate(() => (window as unknown as Bridge).talkflow.settings.get())
    const dir = join(settings.rootDir, settings.folders.notes)
    const file = readdirSync(dir).find((f) => f.endsWith('.md'))!
    expect(readFileSync(join(dir, file), 'utf8')).toMatch(/^---\ntags: \[fumaça\]\n---\n/)
    await win.click('.tag-bar .tag-chip')
    expect(await win.locator('.tag-bar .tag-chip.on').count()).toBe(1)
  })

  it('abre as configurações e as novidades sem erro', async () => {
    const mod = process.platform === 'darwin' ? 'Meta' : 'Control'
    await win.keyboard.press(`${mod}+Comma`)
    await win.waitForSelector('.settings')
    expect(await win.locator('.kbd').count()).toBeGreaterThanOrEqual(5)
    // Histórico de detecção: abre a lista (ao menos o estado do microfone já foi registrado).
    await win.getByRole('button', { name: /^(Show|Ver)$/ }).click()
    await win.waitForSelector('.activity-list li')
    expect(await win.locator('.activity-list li').count()).toBeGreaterThanOrEqual(1)
    await win.getByRole('button', { name: /^(What’s new|Novidades)$/ }).click()
    await win.waitForSelector('.whats-new[open]')
    await win.keyboard.press('Escape')
    expect(errors).toEqual([])
  })

  it('usa a pasta de notas pedida no teste', () => {
    expect(existsSync(notes)).toBe(true)
  })
})
