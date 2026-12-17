import { expect, test } from 'vitest'
import { findAscents } from '../../src/analysis/lift'
import { LIFTS, MERGE_GAP_S } from '../../src/analysis/exercises'

const FPS = 60
const dt = 1 / FPS

/** Sinal sintético: subidas de 0,7 m em 0,9 s (cosseno), separadas por 1 s parado; opcionalmente uma quebra de velocidade a meio. */
function series(opts: { dipAt?: number; dipFrames?: number } = {}) {
  const y: number[] = [], v: number[] = []
  const rise = Math.round(0.9 * FPS)
  const push = (yy: number, vv: number) => { y.push(yy); v.push(vv) }
  let base = 0
  for (let rep = 0; rep < 2; rep++) {
    for (let i = 0; i < 30; i++) push(base, 0)
    for (let i = 0; i <= rise; i++) {
      const u = i / rise
      push(base + 0.35 * (1 - Math.cos(Math.PI * u)), 0.35 * Math.PI * Math.sin(Math.PI * u) / 0.9)
    }
    base += 0.7
    if (rep === 0 && opts.dipAt !== undefined) {
      // a velocidade cai abaixo de zero durante `dipFrames` frames, a meio da 1.ª subida (ruído do seguimento)
      const m = 30 + opts.dipAt
      for (let k = 0; k < (opts.dipFrames ?? 0); k++) v[m + k] = -0.2
    }
    for (let i = 0; i < 20; i++) { base -= 0.7 / 20; push(base, -0.7 / 20 / dt * 0.3) }
  }
  return { y, v, t: y.map((_, i) => i * dt) }
}
const rules = (t: number[], k: keyof typeof LIFTS = 'agach') => ({ t, minDur: LIFTS[k].minDur, mergeGap: MERGE_GAP_S })

test('subidas limpas: 2 repetições com e sem regras', () => {
  const { y, v, t } = series()
  expect(findAscents(y, v, 0.12)).toHaveLength(2)
  expect(findAscents(y, v, 0.12, rules(t))).toHaveLength(2)
})

test('uma quebra curta de velocidade a meio da subida não a parte em duas', () => {
  const { y, v, t } = series({ dipAt: 25, dipFrames: 4 }) // 4 frames a 60 fps = 0,07 s
  expect(findAscents(y, v, 0.12)).toHaveLength(3) // sem regras: a subida parte-se
  const reps = findAscents(y, v, 0.12, rules(t))
  expect(reps).toHaveLength(2)
  expect(t[reps[0]![1]]! - t[reps[0]![0]]!).toBeGreaterThan(0.8) // a primeira repetição ficou inteira
})

test('uma subida de 14 cm em 0,15 s (ruído) é descartada pela duração mínima, mas conta sem regras', () => {
  const n = 120
  const y = new Array<number>(n).fill(0), v = new Array<number>(n).fill(0)
  for (let i = 40; i < 49; i++) { y[i] = 0.14 * ((i - 40) / 8); v[i] = 0.9 }
  for (let i = 49; i < n; i++) y[i] = 0.14
  v[49] = 0
  const t = y.map((_, i) => i * dt)
  expect(findAscents(y, v, 0.12)).toHaveLength(1)
  expect(findAscents(y, v, 0.12, rules(t))).toHaveLength(0)
})

test('duas subidas separadas por uma descida real (mais de MERGE_GAP_S) não se juntam', () => {
  const { y, v, t } = series()
  expect(findAscents(y, v, 0.12, rules(t))).toHaveLength(2)
})
