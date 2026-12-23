import { expect, test } from 'vitest'
import { trainingBests } from '../src/analysis/history'
import type { Rep } from '../src/analysis/lift'

const rep = (mpv: number) => ({ mpv, pv: mpv * 1.5 }) as Rep
const s = (cargaKg: number, v: number[], falhada = false) => ({ exercicio: 'agach' as const, cargaKg, reps: v.map(rep), falhada })

test('Treino: uma série falhada sem repetições não estraga a melhor velocidade', () => {
  expect(trainingBests([s(100, [0.5, 0.6]), s(140, [], true)]).velocity).toBe(0.6)
  expect(trainingBests([s(140, [], true)]).velocity).toBeNull()
})

test('Treino: a carga máxima não conta tentativas falhadas', () => {
  expect(trainingBests([s(100, [0.5]), s(140, [0.1], true)]).load).toBe(100)
  expect(trainingBests([s(140, [], true)]).load).toBeNull()
})
