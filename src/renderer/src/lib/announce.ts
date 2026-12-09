import { DICTS, type Lang } from '../../../shared/i18n'

/** O mínimo de uma voz do sistema que importa aqui (facilita testar sem navegador). */
export interface VoiceLike {
  lang: string
}

const BCP: Record<Lang, string> = { pt: 'pt-BR', en: 'en-US' }

function voiceFor<V extends VoiceLike>(voices: V[], lang: Lang): V | undefined {
  const bcp = BCP[lang].toLowerCase()
  const norm = (v: V): string => v.lang.toLowerCase().replace('_', '-')
  return voices.find((v) => norm(v) === bcp) ?? voices.find((v) => norm(v).startsWith(bcp.slice(0, 2)))
}

/**
 * Fala no idioma do app quando o sistema tem voz nele. Sem essa voz (Windows em inglês sem a
 * voz em português, por exemplo), a frase sai em inglês: uma voz inglesa lendo português fica
 * incompreensível. Sem saber das vozes, fica o idioma do app.
 */
export function pickVoice<V extends VoiceLike>(voices: V[], lang: Lang): { lang: Lang; voice?: V } {
  const own = voiceFor(voices, lang)
  if (own) return { lang, voice: own }
  const en = voiceFor(voices, 'en')
  return en ? { lang: 'en', voice: en } : { lang }
}

/** O Chromium carrega a lista de vozes depois de abrir; espera ela chegar (um pouco). */
function systemVoices(): Promise<SpeechSynthesisVoice[]> {
  const now = speechSynthesis.getVoices()
  if (now.length) return Promise.resolve(now)
  return new Promise((resolve) => {
    const done = (): void => resolve(speechSynthesis.getVoices())
    speechSynthesis.addEventListener('voiceschanged', done, { once: true })
    setTimeout(done, 1500)
  })
}

if (typeof speechSynthesis !== 'undefined') speechSynthesis.getVoices()

/** Avisa por voz que a gravação começou ou acabou. */
export async function announce(what: 'start' | 'end', appLang: Lang): Promise<void> {
  if (typeof speechSynthesis === 'undefined') return
  try {
    const { lang, voice } = pickVoice(await systemVoices(), appLang)
    const r = DICTS[lang].recorder
    const u = new SpeechSynthesisUtterance(what === 'start' ? r.announceStart : r.announceEnd)
    u.lang = BCP[lang]
    if (voice) u.voice = voice
    u.rate = 0.95
    // Uma frase nova corta a anterior em vez de formar fila.
    speechSynthesis.cancel()
    speechSynthesis.speak(u)
  } catch {
    /* sem voz no sistema: o aviso visual continua valendo */
  }
}
