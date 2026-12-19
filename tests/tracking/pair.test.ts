import { expect, test } from 'vitest'
import { stablePair, type PairObs } from '../../src/tracking/pair'

const o = (dx: number, dy: number, ratio: number, fx = 300, fy = 200): PairObs => ({ dx, dy, ratio, fx, fy })

test('3 observações concordantes (<10%) dão o par pela mediana; 2 não chegam', () => {
  const p = stablePair([o(60, 40, 0.93), o(62, 41, 0.92), o(58, 39, 0.94)])!
  expect(p.dx).toBe(60); expect(p.dy).toBe(40); expect(p.ratio).toBeCloseTo(0.93, 2)
  expect(stablePair([o(60, 40, 0.93), o(62, 41, 0.92)])).toBeNull()
})

test('círculos que mudam de sítio ou de tamanho de frame para frame não fazem par', () => {
  expect(stablePair([o(55, 68, 0.5), o(-65, 60, 0.5), o(66, -65, 0.5), o(31, -68, 0.88)])).toBeNull() // o que se viu no agachamento real a seguir
  expect(stablePair([o(60, 40, 0.5), o(60, 40, 0.7), o(60, 40, 0.93)])).toBeNull() // vetor certo, razão a saltar
})

test('um outlier no meio não estraga o grupo que concorda', () => {
  expect(stablePair([o(60, 40, 0.93), o(-70, 10, 0.5), o(61, 40, 0.93), o(59, 41, 0.93)])).not.toBeNull()
})

test('a aprender a seguir exige que a frente se tenha movido: um círculo parado do fundo concordaria sempre', () => {
  const still = [o(60, 40, 0.93), o(60, 40, 0.93), o(60, 40, 0.93)]
  expect(stablePair(still, { minSpread: 20 })).toBeNull()
  expect(stablePair([o(60, 40, 0.93, 300, 200), o(60, 40, 0.93, 300, 230), o(60, 40, 0.93, 300, 260)], { minSpread: 20 })).not.toBeNull()
})

test('vetor muito curto (o de trás quase escondido) tolera 3 px de ruído', () => {
  expect(stablePair([o(14, 10, 0.97), o(16, 11, 0.97), o(13, 9, 0.97)])).not.toBeNull()
})
