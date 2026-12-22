import { G, LIFTS, MERGE_GAP_S, type LiftKey } from './exercises'
import { buildTrajectory, MIN_SAMPLES, type Sample, type Trajectory } from './trajectory'
import { classifyAscents, RULES } from './validity'

export interface Rep {
  /** Índices (na trajetória) do início, do fim, do pico e do fim da fase propulsiva. */
  s: number; e: number; pk: number; pe: number
  /** Velocidade média da subida (VM), velocidade média propulsiva (VMP) e pico, em m/s. */
  mv: number; mpv: number; pv: number
  /** Tempo até ao pico e duração da subida, em s. */
  tpv: number; dur: number
  /** Deslocamento da subida, em m. */
  disp: number
  /** Descida: do ponto mais alto antes da subida (desde o fim da subida anterior, ou o início do vídeo) até ao fundo, em m. É com ela que se compara uma fita métrica. Ausente nos olímpicos e nas análises por recalcular. */
  desc?: number
  /** Força média (fase propulsiva) e de pico, em N; potência média e de pico, em W. */
  fm: number; fp: number; pm: number; pp: number
  /** false = subida detetada mas não contada (ver `classifyAscents`). Ausente = contada. */
  contada?: boolean
  /** Porque é que as regras não a contaram, e o rótulo que se mostra ("tirar da barra", "pousar", "ajuste"). */
  motivo?: string
  rotulo?: string
  /** true se o utilizador decidiu incluir ou excluir esta subida, por cima das regras. */
  manual?: boolean
  /** Só na vista de frente: inclinação máxima da barra (esquerda − direita, em módulo) durante a subida, em cm. */
  incl?: number
}

/** Uma repetição conta se não foi marcada como não contada. */
export const isCounted = (r: Pick<Rep, 'contada'>) => r.contada !== false

/** `reps` são as subidas contadas; `ascents` todas as detetadas (com as não contadas marcadas), por ordem. */
export type LiftResult = Trajectory & { exKey: LiftKey; reps: Rep[]; ascents: Rep[]; loss: number | null }

/** Velocidade média entre os índices s e e = deslocamento / tempo (a média das amostras dá −1,7% por contar n em vez de n−1 intervalos). */
const meanV = (y: number[], t: number[], s: number, e: number) => (e > s ? (y[e]! - y[s]!) / (t[e]! - t[s]!) : 0)

export interface AscentRules {
  /** Tempos (s) de cada amostra. */
  t: number[]
  /** Duração mínima de uma subida, em s. */
  minDur: number
  /** Subidas separadas por menos de isto, sem descerem mais de metade de minD, juntam-se. */
  mergeGap: number
}

/**
 * Subidas (fase concêntrica): intervalos [s, e] de velocidade positiva com deslocamento mínimo minD.
 * Com `rules`, junta subidas separadas por quebras de velocidade muito curtas e descarta as mais curtas que `minDur`:
 * ruído do seguimento a oscilar (±2 m/s) dava 6 "repetições" de 14 cm num vídeo com 2 subidas reais.
 * `minD` manda na junção de subidas; `keepD` (≤ minD) é o deslocamento mínimo para a subida ser devolvida de todo.
 */
export function findAscents(y: number[], v: number[], minD: number, rules?: AscentRules, keepD = minD): Array<[number, number]> {
  const runs: Array<[number, number]> = []
  const n = v.length
  let i = 0
  while (i < n) {
    if (v[i]! > 0.08) {
      let s = i
      while (s > 0 && v[s - 1]! > 0.01) s--
      let e = i
      while (e < n - 1 && v[e + 1]! > 0.01) e++
      runs.push([s, e])
      i = e + 1
    } else i++
  }
  const merged: Array<[number, number]> = []
  for (const [s, e] of runs) {
    const prev = merged[merged.length - 1]
    if (rules && prev && rules.t[s]! - rules.t[prev[1]]! <= rules.mergeGap && y[prev[1]]! - y[s]! < 0.5 * minD) prev[1] = e
    else merged.push([s, e])
  }
  return merged.filter(([s, e]) => {
    let ymax = -Infinity
    for (let k = s; k <= e; k++) ymax = Math.max(ymax, y[k]!)
    return ymax - y[s]! >= keepD && (!rules || rules.t[e]! - rules.t[s]! >= rules.minDur)
  })
}

export function repMetrics(tr: Trajectory, s: number, e: number, mass: number): Rep {
  const { t, y, v, a } = tr
  let pk = s
  for (let k = s; k <= e; k++) if (v[k]! > v[pk]!) pk = k
  let pe = e
  for (let k = pk; k <= e; k++) if (a[k]! < -G) { pe = k; break }
  if (pe <= s) pe = e
  const F = (k: number) => mass * (G + a[k]!)
  const P = (k: number) => F(k) * v[k]!
  let fm = 0, pm = 0, fp = -Infinity, pp = -Infinity
  for (let k = s; k <= pe; k++) { fm += F(k); pm += P(k) }
  fm /= pe - s + 1
  pm /= pe - s + 1
  for (let k = s; k <= e; k++) { fp = Math.max(fp, F(k)); pp = Math.max(pp, P(k)) }
  let ymax = -Infinity
  for (let k = s; k <= e; k++) ymax = Math.max(ymax, y[k]!)
  return {
    s, e, pk, pe, mv: meanV(y, t, s, e), mpv: meanV(y, t, s, pe), pv: v[pk]!,
    tpv: t[pk]! - t[s]!, dur: t[e]! - t[s]!, disp: ymax - y[s]!, fm, fp, pm, pp,
  }
}

/** Perda de velocidade (%) = (melhor VMP − VMP da última repetição) / melhor VMP. */
export function velocityLoss(reps: Rep[]): number | null {
  if (reps.length < 2) return null
  const best = Math.max(...reps.map(r => r.mpv))
  return ((best - reps[reps.length - 1]!.mpv) / best) * 100
}

/**
 * @param mPerPx escala em metros por píxel
 * @param slow fator de câmara lenta (1 = velocidade normal)
 * @param mass massa total da barra, em kg
 */
export function analyseLift(
  samples: Sample[], mPerPx: number, slow: number, exKey: LiftKey, mass: number,
): LiftResult | { err: string } {
  if (samples.length < MIN_SAMPLES) {
    return { err: 'Poucos frames analisados. Corta menos o vídeo ou verifica se o marcador ficou seguido.' }
  }
  const ex = LIFTS[exKey]
  const tr = buildTrajectory(samples, mPerPx, slow, ex.fc)
  const slowLift = ex.kind === 'slow'
  // supino e agachamento: devolve também as subidas curtas (tirar e pousar a barra, ajustes) para as marcar como não contadas
  const found = findAscents(tr.y, tr.v, ex.minD, { t: tr.t, minDur: ex.minDur, mergeGap: MERGE_GAP_S }, slowLift ? RULES.candidateMinD : ex.minD)
    .map(([s, e]) => repMetrics(tr, s, e, mass))
  const ascents = slowLift ? classifyAscents(tr, found, ex.minD) : found
  const reps = ascents.filter(isCounted)
  return { ...tr, exKey, reps, ascents, loss: slowLift ? velocityLoss(reps) : null }
}
