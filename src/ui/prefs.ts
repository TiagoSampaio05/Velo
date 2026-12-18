/** Preferências em localStorage que nunca lançam: no Safari com bloqueio de dados ou em modo privado o acesso pode falhar. */
export const getPref = (key: string): string | null => {
  try { return localStorage.getItem(key) } catch { return null }
}
export const setPref = (key: string, value: string): void => {
  try { localStorage.setItem(key, value) } catch { /* sem persistência: a app continua com o valor em memória */ }
}

/** Última carga usada por atleta e exercício (kg), ou null se nunca houve. */
export const lastLoad = (athleteId: string, exercise: string): number | null => {
  const v = Number(getPref(`velo.load.${athleteId}.${exercise}`))
  return v > 0 ? v : null
}
export const saveLoad = (athleteId: string, exercise: string, kg: number): void => setPref(`velo.load.${athleteId}.${exercise}`, String(kg))
/** Soma `delta` à carga escrita (vazia = 0), em passos de 0,5 kg, nunca abaixo de 0. */
export const stepLoad = (current: string, delta: number): number => Math.max(0, Math.round((((Number(current) || 0) + delta) * 2)) / 2)
