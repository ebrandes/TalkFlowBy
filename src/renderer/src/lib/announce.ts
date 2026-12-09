/** Fala uma frase curta com a voz do sistema (Windows e macOS trazem vozes em português e inglês). */
export function speak(text: string, lang: string): void {
  if (typeof speechSynthesis === 'undefined') return
  try {
    const bcp = lang === 'pt' ? 'pt-BR' : 'en-US'
    const u = new SpeechSynthesisUtterance(text)
    u.lang = bcp
    const prefix = bcp.slice(0, 2)
    const voices = speechSynthesis.getVoices()
    const voice = voices.find((v) => v.lang === bcp) ?? voices.find((v) => v.lang.toLowerCase().startsWith(prefix))
    if (voice) u.voice = voice
    // Uma frase nova corta a anterior em vez de formar fila.
    speechSynthesis.cancel()
    speechSynthesis.speak(u)
  } catch {
    /* sem voz no sistema: o aviso visual continua valendo */
  }
}
