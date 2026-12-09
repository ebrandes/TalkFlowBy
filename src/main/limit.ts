/**
 * Roda `fn` em cada item com no máximo `limit` ao mesmo tempo, mantendo a ordem do resultado.
 * Abrir milhares de notas de uma vez estoura o limite de arquivos abertos (no Mac o padrão é 256).
 */
export async function mapLimit<T, R>(items: readonly T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length)
  let next = 0
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i], i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return out
}
