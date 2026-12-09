import { describe, expect, it } from 'vitest'
import { pickVoice } from '../src/renderer/src/lib/announce'

const v = (lang: string): { lang: string } => ({ lang })

describe('aviso por voz', () => {
  it('fala no idioma do app quando o sistema tem a voz', () => {
    expect(pickVoice([v('en-US'), v('pt-BR')], 'pt')).toEqual({ lang: 'pt', voice: v('pt-BR') })
    expect(pickVoice([v('en_GB'), v('pt-PT')], 'pt')).toEqual({ lang: 'pt', voice: v('pt-PT') })
  })

  it('sem voz em português (Windows em inglês), fala a frase em inglês', () => {
    expect(pickVoice([v('en-US'), v('en-GB')], 'pt')).toEqual({ lang: 'en', voice: v('en-US') })
  })

  it('sem saber das vozes, fica o idioma do app', () => {
    expect(pickVoice([], 'pt')).toEqual({ lang: 'pt' })
    expect(pickVoice([v('es-ES')], 'pt')).toEqual({ lang: 'pt' })
  })
})
