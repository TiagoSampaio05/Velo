import type { GrayFrame } from '../tracking/frame'

/**
 * Atividade entre dois frames: diferença média absoluta, por pixel, depois de tirar a média de cada linha a cada frame
 * (a luz a piscar, em faixas, muda a média das linhas e não o conteúdo). `x0`–`x1` limita as colunas (à volta do disco).
 * Passo de 2 px nos dois eixos: chega para detetar movimento e custa um quarto.
 */
export function frameActivity(a: GrayFrame, b: GrayFrame, x0 = 0, x1 = a.w): number {
  const lo = Math.max(0, Math.floor(x0)), hi = Math.min(a.w, Math.ceil(x1))
  let sum = 0, n = 0
  for (let y = 0; y < a.h; y += 2) {
    let ma = 0, mb = 0, c = 0
    for (let x = lo; x < hi; x += 2) { ma += a.g[y * a.w + x]!; mb += b.g[y * a.w + x]!; c++ }
    if (!c) continue
    ma /= c; mb /= c
    for (let x = lo; x < hi; x += 2) { sum += Math.abs(a.g[y * a.w + x]! - ma - (b.g[y * a.w + x]! - mb)); n++ }
  }
  return n ? sum / n : 0
}

export interface AutoTrimOptions {
  /** Margem antes do primeiro e depois do último movimento, em s. */
  pad: number
  /** Duração mínima da série devolvida, em s. */
  minLen: number
  /** Fração do intervalo entre o ruído (percentil 10: numa série o movimento ocupa quase todo o vídeo, a mediana já seria movimento) e o movimento forte (percentil 95) a partir da qual há movimento. */
  level: number
  /** Movimento tem de durar este nº de amostras seguidas para contar (ignora um sobressalto). */
  run: number
}
export const AUTO_TRIM: AutoTrimOptions = { pad: 0.5, minLen: 1, level: 0.25, run: 2 }

/**
 * Início e fim da série a partir da atividade ao longo do vídeo. `act[i]` é a atividade entre a amostra i−1 e a i (act[0] é
 * ignorado), `times[i]` o instante da amostra i. Devolve null se não há movimento claro (por exemplo vídeo parado, ou
 * movimento em todo o lado com a mesma força).
 */
export function autoTrim(times: number[], act: number[], duration: number, o: Partial<AutoTrimOptions> = {}): { start: number; end: number } | null {
  const { pad, minLen, level, run } = { ...AUTO_TRIM, ...o }
  const n = Math.min(times.length, act.length)
  if (n < run + 3) return null
  const s = act.slice(1, n).sort((a, b) => a - b)
  const base = s[Math.floor(s.length * 0.1)]!, top = s[Math.floor(s.length * 0.95)]!
  if (!(top - base > 0.3)) return null // sem diferença entre parado e em movimento
  const thr = base + level * (top - base)
  const moving = (i: number) => act[i]! > thr
  let first = -1, last = -1
  for (let i = 1; i + run <= n; i++) {
    let all = true
    for (let k = 0; k < run; k++) if (!moving(i + k)) { all = false; break }
    if (all) { if (first < 0) first = i; last = i + run - 1 }
  }
  if (first < 0) return null
  const start = Math.max(0, times[first - 1]! - pad), end = Math.min(duration, times[last]! + pad)
  return end - start >= minLen ? { start, end } : null
}
