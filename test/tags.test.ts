import { describe, expect, it } from 'vitest'
import { cleanTag, readTags, tagCounts, uniqueTags, writeTags } from '../src/shared/tags'

const meeting = `---
data: 2026-12-07 10:00
duracao: 32 min
---

# Daily

> Resumo.
`

describe('tags', () => {
  it('limpa e junta tags repetidas', () => {
    expect(cleanTag('  #Cliente X ')).toBe('Cliente-X')
    expect(cleanTag('a,b:[c]')).toBe('abc')
    expect(uniqueTags(['P1', 'p1', ' cliente ', ''])).toEqual(['P1', 'cliente'])
  })

  it('lê os formatos do YAML', () => {
    expect(readTags('---\ntags: [a, "b c"]\n---\n')).toEqual(['a', 'b-c'])
    expect(readTags('---\ntags: a, b\n---\n')).toEqual(['a', 'b'])
    expect(readTags('---\ntitle: x\ntags:\n  - a\n  - b\nother: 1\n---\n')).toEqual(['a', 'b'])
    expect(readTags('# Sem cabeçalho\n')).toEqual([])
    expect(readTags(meeting)).toEqual([])
  })

  it('escreve sem mexer no resto da nota', () => {
    const tagged = writeTags(meeting, ['Cliente X', 'P1'])
    expect(tagged).toBe(meeting.replace('duracao: 32 min\n', 'duracao: 32 min\ntags: [Cliente-X, P1]\n'))
    expect(readTags(tagged)).toEqual(['Cliente-X', 'P1'])
    expect(writeTags(tagged, ['P1'])).toContain('tags: [P1]\n---')
    expect(writeTags(tagged, [])).toBe(meeting)
  })

  it('troca a lista em linhas', () => {
    const md = '---\ntags:\n  - a\n  - b\nx: 1\n---\nCorpo\n'
    expect(writeTags(md, ['c'])).toBe('---\ntags: [c]\nx: 1\n---\nCorpo\n')
  })

  it('cria e remove o cabeçalho de uma nota solta', () => {
    const note = '# Ideias\n\nTexto\n'
    const tagged = writeTags(note, ['projeto'])
    expect(tagged).toBe('---\ntags: [projeto]\n---\n\n# Ideias\n\nTexto\n')
    expect(writeTags(tagged, [])).toBe('\n# Ideias\n\nTexto\n'.replace(/^\n/, ''))
    expect(writeTags(note, [])).toBe(note)
  })

  it('mantém CRLF', () => {
    const md = '---\r\ndata: x\r\n---\r\n\r\n# T\r\n'
    expect(writeTags(md, ['a'])).toBe('---\r\ndata: x\r\ntags: [a]\r\n---\r\n\r\n# T\r\n')
  })

  it('conta as tags mais usadas', () => {
    expect(tagCounts([['a', 'B'], ['b'], undefined, ['c']])).toEqual([
      { tag: 'B', count: 2 },
      { tag: 'a', count: 1 },
      { tag: 'c', count: 1 }
    ])
  })
})
