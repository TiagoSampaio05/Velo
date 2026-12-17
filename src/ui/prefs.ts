/** Preferências em localStorage que nunca lançam: no Safari com bloqueio de dados ou em modo privado o acesso pode falhar. */
export const getPref = (key: string): string | null => {
  try { return localStorage.getItem(key) } catch { return null }
}
export const setPref = (key: string, value: string): void => {
  try { localStorage.setItem(key, value) } catch { /* sem persistência: a app continua com o valor em memória */ }
}
