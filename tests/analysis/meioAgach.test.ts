import { describe, expect, test } from 'vitest'
import { LIFTS } from '../../src/analysis/exercises'
import { analyseLift } from '../../src/analysis/lift'
import { plausibilityIssues } from '../../src/analysis/plausibility'
import type { Sample } from '../../src/analysis/trajectory'
import { weekResults } from '../../src/analysis/testWeeks'
import type { Rep } from '../../src/analysis/lift'
import type { Series, TestWeek } from '../../src/storage/model'

const MPP = 0.45 / 150
/** Meio agachamento sintético: subidas de 35 cm com perfil cosseno, 60 fps (resposta certa à mão: VM = 0,35/T, pico = 0,35·π/(2T)). */
function half(ups: number[], fs = 60): Sample[] {
  const seq: Array<['s' | 'd' | 'u', number]> = [['s', 0.5]]
  for (const d of ups) seq.push(['d', 0.75], ['s', 0.12], ['u', d], ['s', 0.4])
  const out: Sample[] = []
  let y = 0
  for (const [kind, d] of seq) {
    const n = Math.round(d * fs)
    for (let k = 0; k < n; k++) {
      const c = (1 - Math.cos(Math.PI * (k / n))) / 2
      out.push({ t: out.length / fs, x: 320, y: 260 - (kind === 'd' ? y - 0.35 * c : kind === 'u' ? y + 0.35 * c : y) / MPP })
    }
    if (kind === 'd') y -= 0.35
    if (kind === 'u') y += 0.35
  }
  return out
}

describe('meio agachamento', () => {
  test('configuração: exercício próprio, com velocidade mínima de 0,33 m/s e subida mínima de 10 cm', () => {
    expect(LIFTS.meioAgach).toMatchObject({ nome: 'Meio agachamento', kind: 'slow', fc: 6, mvt: 0.33, minD: 0.1, minDur: 0.3 })
    expect(LIFTS.meioAgach.nome).not.toBe(LIFTS.agach.nome)
    expect(LIFTS.meioAgach.mvt).not.toBe(LIFTS.agach.mvt)
  })

  test('subidas de 35 cm em 0,8 s e 0,95 s: 2 repetições, deslocamento 35 cm, VM e pico certos (5%)', () => {
    const r = analyseLift(half([0.8, 0.95]), MPP, 1, 'meioAgach', 100)
    if ('err' in r) throw new Error(r.err)
    expect(r.reps).toHaveLength(2)
    ;[0.8, 0.95].forEach((T, i) => {
      expect(Math.abs(r.reps[i]!.disp - 0.35)).toBeLessThan(0.02)
      expect(Math.abs(r.reps[i]!.mv - 0.35 / T) / (0.35 / T)).toBeLessThan(0.05)
      expect(Math.abs(r.reps[i]!.pv - (0.35 * Math.PI) / (2 * T)) / ((0.35 * Math.PI) / (2 * T))).toBeLessThan(0.05)
    })
  })

  test('uma subida de 8 cm não conta (abaixo do mínimo do exercício)', () => {
    const s = half([0.8]).map(p => ({ ...p, y: 260 - (260 - p.y) * (0.08 / 0.35) }))
    const r = analyseLift(s, MPP, 1, 'meioAgach', 100)
    expect('err' in r ? 0 : r.reps.length).toBe(0)
  })

  test('plausibilidade: deslocamento acima de ~55 cm fica a verificar, 35 cm não', () => {
    const rep = (disp: number): Rep => ({ s: 0, e: 1, pk: 0, pe: 1, mv: 0.4, mpv: 0.4, pv: 0.7, tpv: 0, dur: 1, disp, fm: 0, fp: 0, pm: 0, pp: 0 })
    expect(plausibilityIssues('meioAgach', [rep(0.35)], 0, null)).toEqual([])
    expect(plausibilityIssues('meioAgach', [rep(0.7)], 0, null).join()).toContain('Deslocamento de 70 cm')
    expect(plausibilityIssues('agach', [rep(0.7)], 0, null)).toEqual([]) // no agachamento completo 70 cm é normal
  })

  const W: TestWeek = { id: 'w1', nome: 'Testes · 2026-12', mes: '2026-12' }
  let n = 0
  const ser = (load: number, v: number, ex: Series['exercicio']): Series => ({
    id: `s${++n}`, atletaId: 'a1', sessaoId: 'd', exercicio: ex, cargaKg: load, vista: 'lado', fpsFicheiro: 60, fatorCamaraLenta: 1, metrosPorPixel: 0.001, versaoAlgoritmo: 1,
    trajetoria: { t: [], x: [], y: [], confianca: [] }, semanaId: 'w1',
    reps: [{ s: 0, e: 1, pk: 0, pe: 1, mv: v, mpv: v, pv: v * 1.6, tpv: 0, dur: 1, disp: 0.35, fm: 0, fp: 0, pm: 0, pp: 0 }],
  } as Series)
  const line = (l: number) => 1.2 - 0.01 * l

  test('semana de testes: 1RM estimado com 0,33 m/s, e o agachamento completo não se mistura (usa 0,31)', () => {
    const loads = [50, 60, 70, 80]
    const both = [...loads.map(l => ser(l, line(l), 'meioAgach')), ser(100, 0.2, 'meioAgach'), ...loads.map(l => ser(l, line(l) - 0.1, 'agach')), ser(100, 0.1, 'agach')]
    const [m] = weekResults(both, [W], 'a1', 'meioAgach')
    expect(m!.attempts).toHaveLength(5) // só as séries do meio agachamento
    expect(m!.mvt).toMatchObject({ origem: 'referencia', valor: 0.33 })
    expect(m!.oneRMEstimado).toBeCloseTo(87, 3) // 1,2 − 0,01·L = 0,33
    const [a] = weekResults(both, [W], 'a1', 'agach')
    expect(a!.attempts).toHaveLength(5)
    expect(a!.mvt).toMatchObject({ valor: 0.31 })
    expect(a!.oneRMEstimado).toBeCloseTo(79, 3) // 1,1 − 0,01·L = 0,31
  })
})
