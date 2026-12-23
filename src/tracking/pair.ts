import { edgeField, findBackDisc, pairOf, trackDisc, type Disc, type PairHint } from './disc'
import { cropFrame, type GrayFrame } from './frame'

/**
 * Disco do outro lado da barra confirmado em vários frames. Um só frame chegava para aceitar um círculo do fundo como "disco de
 * trás" (e depois o seguimento recuperava para ele); com a barra rígida e a câmara parada o vetor entre os dois discos e a razão
 * dos raios são constantes, e um círculo do fundo (parado) ou do atleta não os mantém enquanto a barra se mexe.
 */
export interface PairObs extends PairHint { /** Centro do disco da frente nesse frame (px). */ fx: number; fy: number }

export interface StableOpts {
  /** Observações concordantes necessárias. */
  min?: number
  /** Desvio máximo do vetor (em fração do seu comprimento, com piso de 3 px) e da razão dos raios. */
  tol?: number
  /** Afastamento mínimo (px) entre as posições da frente das observações que concordam: com 0 aceita-se um disco do fundo parado. */
  minSpread?: number
}

const median = (a: number[]) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]! }

/** O par que ≥ `min` observações confirmam (vetor e razão a menos de `tol`), pela mediana delas; null se nenhum grupo chega. */
export function stablePair(obs: PairObs[], { min = 3, tol = 0.1, minSpread = 0 }: StableOpts = {}): PairHint | null {
  let best: PairObs[] = []
  for (const a of obs) {
    const dv = Math.max(3, tol * Math.hypot(a.dx, a.dy))
    const grp = obs.filter(b => Math.hypot(b.dx - a.dx, b.dy - a.dy) <= dv && Math.abs(b.ratio - a.ratio) <= tol * a.ratio)
    if (grp.length > best.length) best = grp
  }
  if (best.length < min) return null
  if (minSpread > 0) {
    let spread = 0
    for (const a of best) for (const b of best) spread = Math.max(spread, Math.hypot(a.fx - b.fx, a.fy - b.fy))
    if (spread < minSpread) return null
  }
  return { dx: median(best.map(o => o.dx)), dy: median(best.map(o => o.dy)), ratio: median(best.map(o => o.ratio)) }
}

/** O disco de trás procurado só num recorte à volta do da frente (mais barato do que o frame inteiro). `thrRef`: ver `edgeField`. */
export function backNear(f: GrayFrame, front: { x: number; y: number; r: number }, thrRef = 0, light = false): Disc | null {
  const half = Math.ceil(front.r * 2.9 + 6)
  const reg = cropFrame(f, front.x - half, front.y - half, 2 * half + 1, 2 * half + 1)
  if (!reg) return null
  const e = edgeField(reg.frame, thrRef)
  const local = { x: front.x - reg.x0, y: front.y - reg.y0, r: front.r, coverage: 1 }
  const b = e && findBackDisc(reg.frame, local, e, light)
  return b && { ...b, x: b.x + reg.x0, y: b.y + reg.y0 }
}

/**
 * Uma observação do par num frame: ajusta o disco da frente perto de `guess` (±0,4 raios) e procura o de trás. null se não se
 * confirma a frente; `pair` null se se vê a frente mas não o de trás. `front` é o disco ajustado, para a observação seguinte.
 */
export function pairObservation(f: GrayFrame, guess: { x: number; y: number; r: number }, thrRef = 0): { front: Disc; obs: PairObs | null } | null {
  thrRef ||= edgeField(f)?.thr ?? 0 // limiar do frame inteiro, não do recorte (ver `edgeField`)
  const front = trackDisc(f, guess.x, guess.y, guess.r, 0.4 * guess.r, thrRef)
  if (!front || front.coverage < 0.6 || Math.abs(front.r - guess.r) > 0.08 * guess.r) return null
  const back = backNear(f, front, thrRef)
  const p = back && pairOf({ ...front, back })
  return { front, obs: p && { ...p, fx: front.x, fy: front.y } }
}

/** Instantes (s) depois do frame da calibração em que se procura confirmar o par: até a barra se mexer (o corte automático começa 0,5 s antes do movimento). */
export const CONFIRM_DTS = Array.from({ length: 12 }, (_, i) => (i + 1) / 10)
/**
 * O par com a frente já movida pelo menos 0,3 raios entre as observações que concordam. Com a barra parada qualquer círculo
 * parado concorda sempre: nos vídeos reais ficavam "confirmados" a camisola do atleta e um disco arrumado no suporte.
 */
export const movedPair = (obs: PairObs[], r: number): PairHint | null => stablePair(obs, { minSpread: 0.3 * r })

/**
 * Par confirmado na calibração: `first` é o disco do 1.º frame (sem `back` não se procura nos outros) e `frames` os seguintes
 * (`CONFIRM_DTS`). Pára assim que há par. A Calibração faz o mesmo com o worker (`confirmPairOverTime`).
 */
export function confirmPair(first: Disc, frames: Iterable<GrayFrame>, thrRef = 0): PairHint | null {
  const p0 = pairOf(first)
  if (!p0) return null
  const obs: PairObs[] = [{ ...p0, fx: first.x, fy: first.y }]
  let at: { x: number; y: number; r: number } = first
  for (const f of frames) {
    const o = pairObservation(f, at, thrRef)
    if (!o) continue
    at = o.front
    if (o.obs) obs.push(o.obs)
    const p = movedPair(obs, first.r)
    if (p) return p
  }
  return null
}
