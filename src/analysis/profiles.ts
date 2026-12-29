export interface Fit { a: number; b: number; r2: number }

/** Reta de mínimos quadrados y = a + b·x, com r². */
export function linfit(xs: number[], ys: number[]): Fit {
  const n = xs.length
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  let sxy = 0, sxx = 0, syy = 0
  for (let i = 0; i < n; i++) {
    sxy += (xs[i]! - mx) * (ys[i]! - my)
    sxx += (xs[i]! - mx) ** 2
    syy += (ys[i]! - my) ** 2
  }
  const b = sxx ? sxy / sxx : 0
  return { a: my - b * mx, b, r2: sxx && syy ? (sxy * sxy) / (sxx * syy) : 0 }
}

/**
 * Perfil carga-velocidade: ajusta VM = a + b·carga e devolve o 1RM estimado,
 * a carga em que a reta chega à velocidade mínima mvt. null se a reta não descer.
 */
export function loadVelocityProfile(loads: number[], vms: number[], mvt: number): (Fit & { oneRM: number | null }) | null {
  if (loads.length < 3) return null
  const f = linfit(loads, vms)
  return { ...f, oneRM: f.b < 0 ? (mvt - f.a) / f.b : null }
}

/** Erro mínimo da velocidade de uma repetição (m/s): com 3 ou 4 pontos os resíduos podem sair pequenos por acaso. */
const MIN_SD = 0.04

/**
 * Margem do 1RM estimado (kg): o 1RM real cai em estimado ± margem em cerca de 90% dos casos. Cresce com o ruído, com poucas cargas, com
 * cargas muito juntas e com a distância delas ao 1RM. Pode sair Infinity ou NaN (todas as cargas iguais, reta sem declive).
 */
export function oneRMMargin(loads: number[], vs: number[], f: Fit, oneRM: number): number {
  const n = loads.length, mean = loads.reduce((a, b) => a + b, 0) / n
  const sxx = loads.reduce((a, x) => a + (x - mean) ** 2, 0), ssr = loads.reduce((a, x, i) => a + (vs[i]! - f.a - f.b * x) ** 2, 0)
  const s = Math.max(MIN_SD, Math.sqrt(ssr / (n - 2)))
  return (1.64 * s * Math.sqrt(1 / n + (oneRM - mean) ** 2 / sxx)) / Math.abs(f.b)
}
