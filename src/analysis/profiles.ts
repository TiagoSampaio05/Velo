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
