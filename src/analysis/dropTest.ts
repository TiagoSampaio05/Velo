import { DROP_FC, G } from './exercises'
import { buildTrajectory, MIN_SAMPLES, type Sample, type Trajectory } from './trajectory'

export interface DropResult {
  /** Aceleração medida, em m/s². */
  g: number
  /** Erro relativo a 9,81 m/s², em %. */
  errPct: number
  /** Fator de câmara lenta que daria g = 9,81 (slow × sqrt(9,81 / g)). */
  suggest: number
  /** Velocidade de impacto (m/s) e altura da queda (m). */
  vImpact: number
  fall: number
  /** Índices da janela ajustada. */
  s: number
  e: number
}

/** Resolve o sistema 3×3 M·c = R por eliminação de Gauss-Jordan com pivô parcial. */
export function solve3(M: number[][], R: number[]): [number, number, number] {
  const A = M.map((r, i) => [...r, R[i]!])
  for (let c = 0; c < 3; c++) {
    let p = c
    for (let r = c + 1; r < 3; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[p]![c]!)) p = r
    ;[A[c], A[p]] = [A[p]!, A[c]!]
    for (let r = 0; r < 3; r++) {
      if (r === c) continue
      const f = A[r]![c]! / A[c]![c]!
      for (let k = c; k < 4; k++) A[r]![k]! -= f * A[c]![k]!
    }
  }
  return [A[0]![3]! / A[0]![0]!, A[1]![3]! / A[1]![1]!, A[2]![3]! / A[2]![2]!]
}

/** Teste de queda livre: ajusta y = c0 + c1·t + c2·t² à queda e devolve g = −2·c2. */
export function analyseDrop(
  samples: Sample[], mPerPx: number, slow: number,
): (Trajectory & { drop: DropResult }) | { err: string } {
  if (samples.length < MIN_SAMPLES) {
    return { err: 'Poucos frames analisados. Corta menos o vídeo ou verifica se o marcador ficou seguido.' }
  }
  const tr = buildTrajectory(samples, mPerPx, slow, DROP_FC)
  const { t, y, yu, v, fs } = tr
  let im = 0
  for (let i = 0; i < v.length; i++) if (v[i]! < v[im]!) im = i
  let s = im
  while (s > 0 && v[s - 1]! < -0.15) s--
  // ignora o último bocado (impacto)
  const e = im - Math.max(1, Math.round(0.02 * fs))
  if (e - s < 6) {
    return { err: 'Não encontrei a queda. Confirma que a bola cai na vertical e que o marcador foi seguido.' }
  }
  const S = [0, 0, 0, 0, 0]
  const R = [0, 0, 0]
  for (let i = s; i <= e; i++) {
    const tt = t[i]!, yy = yu[i]!
    let p = 1
    for (let k = 0; k < 5; k++) { S[k]! += p; p *= tt }
    R[0]! += yy; R[1]! += yy * tt; R[2]! += yy * tt * tt
  }
  const c = solve3([[S[0]!, S[1]!, S[2]!], [S[1]!, S[2]!, S[3]!], [S[2]!, S[3]!, S[4]!]], R)
  const g = -2 * c[2]
  return {
    ...tr,
    drop: { g, errPct: ((g - G) / G) * 100, suggest: slow * Math.sqrt(G / Math.max(g, 0.01)), vImpact: -v[im]!, fall: y[s]! - y[im]!, s, e: im },
  }
}
