import { expect, test } from 'vitest'
import { stepLoad } from '../../src/ui/prefs'

test('botões de carga: −2,5, +2,5 e +5 a partir do valor escrito, nunca abaixo de 0', () => {
  expect(stepLoad('100', 2.5)).toBe(102.5)
  expect(stepLoad('100', 5)).toBe(105)
  expect(stepLoad('100', -2.5)).toBe(97.5)
  expect(stepLoad('2', -2.5)).toBe(0)
  expect(stepLoad('', 5)).toBe(5)
  expect(stepLoad('abc', 2.5)).toBe(2.5)
  expect(stepLoad('60,5', 2.5)).toBe(2.5) // vírgula não é número para o input type=number; trata como vazio
})
