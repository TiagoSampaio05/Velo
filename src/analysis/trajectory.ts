import { deriv, filtfilt, resample } from './signal'

/** Posição do alvo num frame: t em segundos do ficheiro, x e y em píxeis de vídeo (y para baixo). */
export interface Sample { t: number; x: number; y: number }

/** Trajetória filtrada, em SI, com y positivo para cima e t em tempo real a partir de 0. */
export interface Trajectory {
  t: number[]
  /** Posição vertical sem filtrar, reamostrada. */
  yu: number[]
  x: number[]
  y: number[]
  v: number[]
  a: number[]
  fs: number
}

export const MIN_SAMPLES = 8

/**
 * Converte píxeis em metros, aplica o fator de câmara lenta (tempo real = tempo do ficheiro / slow),
 * reamostra a frequência constante, filtra (corte limitado a 0,3 × fs) e deriva duas vezes.
 */
export function buildTrajectory(samples: Sample[], mPerPx: number, slow: number, fc: number): Trajectory {
  const s0 = samples[0]!
  const T = samples.map(p => (p.t - s0.t) / slow)
  const Yr = samples.map(p => -(p.y - s0.y) * mPerPx)
  const Xr = samples.map(p => (p.x - s0.x) * mPerPx)
  const dts: number[] = []
  for (let i = 1; i < T.length; i++) if (T[i]! > T[i - 1]!) dts.push(T[i]! - T[i - 1]!)
  dts.sort((a, b) => a - b)
  const fs = Math.min(1000, 1 / dts[dts.length >> 1]!)
  const yu = resample(T, Yr, fs)
  const xu = resample(T, Xr, fs)
  const fcc = Math.min(fc, fs * 0.3)
  const y = filtfilt(yu, fcc, fs)
  const x = filtfilt(xu, fcc, fs)
  const v = deriv(y, fs)
  const a = deriv(v, fs)
  return { t: y.map((_, i) => i / fs), yu, x, y, v, a, fs }
}
