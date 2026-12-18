import { expect, test } from 'vitest'
import { bestByLoad, bestVelocity, inversions, loadVelocityFit } from '../../src/analysis/history'
import type { Rep } from '../../src/analysis/lift'

const rep = (mpv: number, pv = mpv + 0.3): Rep => ({ s: 0, e: 1, pk: 0, pe: 1, mv: mpv, mpv, pv, tpv: 0, dur: 1, disp: 0.5, fm: 0, fp: 0, pm: 0, pp: 0 })
const ser = (exercicio: 'agach' | 'arranque', cargaKg: number, ...v: number[]) => ({ exercicio, cargaKg, reps: v.map(x => rep(x)) })

test('melhor velocidade: VMP nos exercícios de força, pico nos olímpicos', () => {
  expect(bestVelocity(ser('agach', 100, 0.5, 0.7, 0.6))).toBe(0.7)
  expect(bestVelocity(ser('arranque', 60, 1.0, 1.2))).toBeCloseTo(1.5) // pico = mpv + 0,3
})

test('melhor velocidade por carga: junta séries com a mesma carga e ordena', () => {
  const pts = bestByLoad([ser('agach', 100, 0.5), ser('agach', 60, 0.9), ser('agach', 100, 0.6, 0.55), ser('agach', 80.04, 0.7)])
  expect(pts).toEqual([{ load: 60, v: 0.9 }, { load: 80, v: 0.7 }, { load: 100, v: 0.6 }])
  expect(bestByLoad([{ exercicio: 'agach', cargaKg: 50, reps: [] }])).toEqual([])
})

test('reta carga-velocidade: pontos exatamente numa reta dão declive −0,01 e R² = 1', () => {
  const f = loadVelocityFit([{ load: 60, v: 0.9 }, { load: 80, v: 0.7 }, { load: 100, v: 0.5 }])!
  expect(f.b).toBeCloseTo(-0.01, 10)
  expect(f.a).toBeCloseTo(1.5, 10)
  expect(f.r2).toBeCloseTo(1, 10)
})

test('reta carga-velocidade com ruído: R² abaixo de 1 e uma velocidade que sobe com a carga dá declive positivo', () => {
  const noisy = loadVelocityFit([{ load: 60, v: 0.9 }, { load: 80, v: 0.78 }, { load: 100, v: 0.5 }, { load: 120, v: 0.45 }])!
  expect(noisy.b).toBeLessThan(0)
  expect(noisy.r2).toBeGreaterThan(0.9)
  expect(noisy.r2).toBeLessThan(1)
  expect(loadVelocityFit([{ load: 60, v: 0.5 }, { load: 100, v: 0.9 }])!.b).toBeGreaterThan(0)
})

test('uma só carga não dá reta', () => {
  expect(loadVelocityFit([{ load: 60, v: 0.9 }])).toBeNull()
  expect(loadVelocityFit([])).toBeNull()
})

test('inversões: velocidade que sobe com a carga conta, a que desce não', () => {
  expect(inversions([{ load: 60, v: 0.9 }, { load: 80, v: 0.7 }, { load: 100, v: 0.5 }])).toBe(0)
  expect(inversions([{ load: 60, v: 0.8 }, { load: 80, v: 0.9 }, { load: 100, v: 0.5 }, { load: 120, v: 0.6 }])).toBe(2)
  expect(inversions([])).toBe(0)
})

import { tickDecimals } from '../../src/ui/charts'
test('marcas dos eixos: passo 0,25 usa 2 casas, 0,5 e 1 usam 1', () => {
  expect(tickDecimals(0.25)).toBe(2)
  expect(tickDecimals(0.5)).toBe(1)
  expect(tickDecimals(1)).toBe(1)
  expect(tickDecimals(0.2)).toBe(1)
})
