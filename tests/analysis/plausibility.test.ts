import { expect, test } from 'vitest'
import { plausibilityIssues } from '../../src/analysis/plausibility'
import type { Rep } from '../../src/analysis/lift'

const rep = (disp: number, pv: number) => ({ s: 0, e: 1, pk: 0, pe: 1, mv: 0, mpv: 0, pv, tpv: 0, dur: 1, disp, fm: 0, fp: 0, pm: 0, pp: 0 }) as Rep

test('valores normais não assinalam nada', () => expect(plausibilityIssues('agach', [rep(0.5, 0.9)], 0.05, 0.02)).toEqual([]))
test('deslocamento, pico, confiança e achatamento assinalam, cada um com o seu motivo', () => {
  expect(plausibilityIssues('supino', [rep(0.95, 0.9)], 0, null)[0]).toMatch(/Deslocamento de 95 cm/)
  expect(plausibilityIssues('agach', [rep(0.5, 3.1)], 0, null)[0]).toMatch(/Pico de 3,1 m\/s/)
  expect(plausibilityIssues('agach', [rep(0.5, 1)], 0.4, null)[0]).toMatch(/40% dos frames/)
  expect(plausibilityIssues('agach', [rep(0.5, 1)], 0, 0.15)[0]).toMatch(/achatado 15%/)
})
test('limites por exercício: 1,2 m de deslocamento é normal no arranque, não no agachamento', () => {
  expect(plausibilityIssues('arranque', [rep(1.2, 2)], 0, null)).toEqual([])
  expect(plausibilityIssues('agach', [rep(1.2, 2)], 0, null)).toHaveLength(1)
})

test('o disco do outro lado da barra assinala "câmara não perpendicular" e esconder-se atrás do da frente', () => {
  expect(plausibilityIssues('agach', [rep(0.5, 0.9)], 0.05, 0.02, false)).toEqual([])
  const out = plausibilityIssues('agach', [rep(0.5, 0.9)], 0.05, 0.02, true)
  expect(out).toHaveLength(1)
  expect(out[0]).toContain('câmara não perpendicular')
  expect(out[0]).toContain('Esconde-o atrás do da frente')
})
