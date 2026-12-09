import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
vi.mock('electron', () => ({ shell: { trashItem: vi.fn(), showItemInFolder: vi.fn() } }))
import { listTree } from '../src/main/library'
import { mapLimit } from '../src/main/limit'
import { fold, searchNotes } from '../src/main/search'
import { files, meetingGroups } from '../src/renderer/src/lib/notes'
import type { LibraryNode } from '../src/shared/types'
import { pt } from '../src/shared/i18n/pt'

const F = { meetings: 'Reuniões', notes: 'Notas' }

/** Grava e muda a data de modificação, como acontece quando a nota é editada de verdade. */
function write(file: string, text: string, at: number): void {
  writeFileSync(file, text)
  utimesSync(file, at, at)
}

describe('muitas reuniões', () => {
  it('cada letra dobrada continua no mesmo lugar do texto original', () => {
    for (const s of ['Reunião — “Ágil” … ÇÃO', 'İstanbul ß 日本 😀', 'é'.normalize('NFC')]) expect(fold(s).length).toBe(s.normalize('NFC').length)
    expect(fold('Migração “P1” — já')).toBe('migracao "p1" - ja')
  })

  it('mapLimit mantém a ordem e respeita o limite', async () => {
    let now = 0
    let peak = 0
    const out = await mapLimit([5, 1, 4, 2, 3], 2, async (n) => {
      peak = Math.max(peak, ++now)
      await new Promise((r) => setTimeout(r, n))
      now--
      return n * 10
    })
    expect(out).toEqual([50, 10, 40, 20, 30])
    expect(peak).toBe(2)
  })

  it('a lista relê só a nota que mudou e esquece a apagada', async () => {
    const root = mkdtempSync(join(tmpdir(), 'tfb-tree-'))
    const dir = join(root, 'Reuniões', '2026', '12')
    mkdirSync(dir, { recursive: true })
    const a = join(dir, '2026-12-01 10h00 - A.md')
    const b = join(dir, '2026-12-02 10h00 - B.md')
    write(a, '---\ntags: [cliente]\n---\n\n# A', 1_000)
    write(b, '# B', 1_000)
    const tagsOf = (tree: LibraryNode[]): Record<string, string[] | undefined> => Object.fromEntries(files(tree).map((f) => [f.name, f.tags]))
    expect(tagsOf(await listTree(root, F))).toEqual({ '2026-12-02 10h00 - B': undefined, '2026-12-01 10h00 - A': ['cliente'] })
    write(a, '---\ntags: [cliente, p1]\n---\n\n# A', 2_000)
    rmSync(b)
    // Pedidos juntos (sincronização mexendo em várias notas) recebem a lista certa.
    const [one, two] = await Promise.all([listTree(root, F), listTree(root, F)])
    expect(tagsOf(two)).toEqual({ '2026-12-01 10h00 - A': ['cliente', 'p1'] })
    expect(tagsOf(one)).toEqual(tagsOf(two))
  })

  it('a busca acha nota editada, mostra o trecho original e prefere as recentes', async () => {
    const root = mkdtempSync(join(tmpdir(), 'tfb-scale-'))
    const dir = join(root, 'Reuniões', '2026', '12')
    mkdirSync(dir, { recursive: true })
    const old = join(dir, '2026-12-01 10h00 - Velha.md')
    const recent = join(dir, '2026-12-08 10h00 - Nova.md')
    write(old, '# Velha\n\nfalamos da Migração “P1”', 1_000)
    write(recent, '# Nova\n\nnada', 1_000)
    expect((await searchNotes(root, 'migracao "p1"')).map((h) => h.snippet)).toEqual(['Velha falamos da Migração “P1”'])
    write(recent, '# Nova\n\noutra MIGRAÇÃO aqui', 2_000)
    const hits = await searchNotes(root, 'migração')
    expect(hits.map((h) => h.path)).toEqual(['Reuniões/2026/12/2026-12-08 10h00 - Nova.md', 'Reuniões/2026/12/2026-12-01 10h00 - Velha.md'])
    expect(hits[0].snippet).toBe('Nova outra MIGRAÇÃO aqui')
  })

  it('separa Hoje, Ontem e Esta semana antes dos meses', () => {
    const at = (d: string): LibraryNode => ({ kind: 'file', name: `${d} 10h00 - R ${d}`, path: `Reuniões/${d}.md` })
    const tree: LibraryNode[] = [
      { kind: 'folder', name: 'Reuniões', path: 'Reuniões', children: ['2026-12-09', '2026-12-08', '2026-12-07', '2026-12-05', '2026-11-30'].map(at) }
    ]
    // Quarta, 9 de dezembro: a semana começou na segunda, dia 7.
    const groups = meetingGroups(tree, '', F, pt, new Set(), null, new Date(2026, 11, 9, 15))
    expect(groups.map((g) => [g.label, g.items.length, g.recent ?? false])).toEqual([
      ['Hoje', 1, true],
      ['Ontem', 1, true],
      ['Esta semana', 1, true],
      ['Dezembro 2026', 1, false],
      ['Novembro 2026', 1, false]
    ])
  })
})
