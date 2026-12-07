/** O que o gravador precisa saber de um dispositivo de áudio (parte de `MediaDeviceInfo`). */
export interface AudioDevice {
  deviceId: string
  groupId: string
  kind: string
}

/**
 * O microfone padrão do sistema mudou (fone conectado, headset desligado)?
 * Compara o aparelho que está gravando com a entrada "default" da lista. Sem como saber
 * (sistema sem "default", grupo vazio), responde false: só a trilha caindo força a troca.
 */
export function defaultMicChanged(currentGroupId: string | undefined, devices: AudioDevice[]): boolean {
  if (!currentGroupId) return false
  const def = devices.find((d) => d.kind === 'audioinput' && d.deviceId === 'default')
  if (!def?.groupId) return false
  return def.groupId !== currentGroupId
}

/** Espera entre tentativas de reabrir uma entrada que caiu: 1 s, 2 s, 4 s… até 15 s. */
export function reconnectDelayMs(attempt: number): number {
  return Math.min(15_000, 1_000 * 2 ** Math.max(0, attempt))
}
