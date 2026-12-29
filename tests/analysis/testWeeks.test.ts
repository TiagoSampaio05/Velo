import { describe, expect, test } from 'vitest'
import { oneRMText, personalMvt, referenceLoads, weekResults } from '../../src/analysis/testWeeks'
import type { Series, TestWeek } from '../../src/storage/model'
import type { Rep } from '../../src/analysis/lift'

const rep = (mpv: number, pv = mpv * 1.6): Rep => ({ s: 0, e: 1, pk: 0, pe: 1, mv: mpv, mpv, pv, tpv: 0, dur: 1, disp: 0.5, fm: 0, fp: 0, pm: 0, pp: 0 })
let n = 0
const ser = (week: string, load: number, vmps: number[], extra: Partial<Series> = {}, ex: Series['exercicio'] = 'supino', atleta = 'a1'): Series =>
  ({ id: `s${++n}`, atletaId: atleta, sessaoId: 'd', exercicio: ex, cargaKg: load, vista: 'lado', fpsFicheiro: 60, fatorCamaraLenta: 1, metrosPorPixel: 0.001, versaoAlgoritmo: 1,
    trajetoria: { t: [], x: [], y: [], confianca: [] }, reps: vmps.map(v => rep(v)), semanaId: week, ...extra })
const W = (id: string, mes: string): TestWeek => ({ id, nome: `Testes · ${mes}`, mes })

// velocidade = 1,2 − 0,01·carga: a 100 kg dá 0,2; a 110 kg dá 0,1 (a reta que o 1RM estimado deve recuperar)
const line = (load: number) => 1.2 - 0.01 * load

describe('semanas de testes', () => {
  test('a repetição máxima é a melhor repetição da carga mais alta conseguida', () => {
    const weeks = [W('w1', '2026-12')]
    const series = [ser('w1', 60, [0.8]), ser('w1', 100, [0.21, 0.19]), ser('w1', 100, [0.2]), ser('w1', 90, [0.3])]
    const [r] = weekResults(series, weeks, 'a1', 'supino')
    expect(r!.max).toMatchObject({ load: 100, v: 0.21, repIndex: 0 })
  })

  test('tentativas falhadas aparecem mas não contam como máximo (marcadas, ou sem repetições contadas)', () => {
    const weeks = [W('w1', '2026-12')]
    const series = [ser('w1', 80, [0.4]), ser('w1', 90, [0.25]), ser('w1', 100, [0.12], { falhada: true }), ser('w1', 105, [], {})]
    const [r] = weekResults(series, weeks, 'a1', 'supino')
    expect(r!.max).toMatchObject({ load: 90, v: 0.25 })
    expect(r!.attempts.map(a => [a.load, a.falhada])).toEqual([[80, false], [90, false], [100, true], [105, true]])
    expect(r!.attempts[3]!.v).toBeNull()
  })

  test('olímpicos usam o pico, não a VMP', () => {
    const weeks = [W('w1', '2026-12')]
    const [r] = weekResults([ser('w1', 60, [1], {}, 'arranque')], weeks, 'a1', 'arranque')
    expect(r!.max!.v).toBeCloseTo(1.6, 6)
    expect(r!.oneRMEstimado).toBeNull() // sem velocidade mínima de referência
    expect(r!.mvt).toBeNull()
  })

  test('só entram o atleta e o exercício pedidos, e só séries de uma semana de testes', () => {
    const weeks = [W('w1', '2026-12')]
    const series = [ser('w1', 100, [0.2]), ser('w1', 200, [0.1], {}, 'supino', 'a2'), ser('w1', 300, [0.1], {}, 'agach'), ser('w1', 400, [0.1], { semanaId: undefined })]
    const rs = weekResults(series, weeks, 'a1', 'supino')
    expect(rs).toHaveLength(1)
    expect(rs[0]!.attempts.map(a => a.load)).toEqual([100])
  })

  test('semanas por ordem de mês, e sem semanas vazias', () => {
    const weeks = [W('w2', '2027-01'), W('w1', '2026-12'), W('w3', '2027-02')]
    const rs = weekResults([ser('w1', 100, [0.2]), ser('w2', 100, [0.2])], weeks, 'a1', 'supino')
    expect(rs.map(r => r.week.id)).toEqual(['w1', 'w2'])
  })

  test('1RM estimado: recupera a carga da reta a partir da subida de cargas (sem a série máxima) com a velocidade de referência', () => {
    const weeks = [W('w1', '2026-12')]
    // mvt de referência do supino = 0,17: 1,2 − 0,01·L = 0,17 ⇒ L = 103
    const series = [50, 60, 70, 80, 90].map(l => ser('w1', l, [line(l)])).concat([ser('w1', 100, [0.2])])
    const [r] = weekResults(series, weeks, 'a1', 'supino')
    expect(r!.mvt).toMatchObject({ origem: 'referencia', valor: 0.17, semanas: 0 })
    expect(r!.warmups.map(p => p.load)).toEqual([50, 60, 70, 80, 90]) // a série máxima fica de fora
    expect(r!.oneRMEstimado).toBeCloseTo(103, 3)
  })

  test('sem 3 cargas de subida: não há 1RM estimado', () => {
    const [r] = weekResults([ser('w1', 60, [0.6]), ser('w1', 80, [0.4]), ser('w1', 100, [0.2])], [W('w1', '2026-12')], 'a1', 'supino')
    expect(r!.oneRMEstimado).toBeNull()
  })

  test('velocidade mínima pessoal: a das semanas anteriores (média) substitui a de referência, e diz de onde veio', () => {
    const weeks = [W('w1', '2026-10'), W('w2', '2026-11'), W('w3', '2026-12')]
    const mk = (w: string, maxV: number) => [50, 60, 70, 80].map(l => ser(w, l, [line(l)])).concat([ser(w, 100, [maxV])])
    const rs = weekResults([...mk('w1', 0.2), ...mk('w2', 0.24), ...mk('w3', 0.22)], weeks, 'a1', 'supino')
    expect(rs[0]!.mvt).toMatchObject({ origem: 'referencia', valor: 0.17 }) // a primeira semana não tem anteriores
    expect(rs[1]!.mvt).toMatchObject({ origem: 'pessoal', semanas: 1 })
    expect(rs[1]!.mvt!.valor).toBeCloseTo(0.2, 6)
    expect(rs[2]!.mvt).toMatchObject({ origem: 'pessoal', semanas: 2 })
    expect(rs[2]!.mvt!.valor).toBeCloseTo(0.22, 6)
    // com a pessoal (0,22) o 1RM sobe a carga em que a reta chega a 0,22 ⇒ 98 kg; com a de referência (0,17) seria 103
    expect(rs[2]!.oneRMEstimado).toBeCloseTo(98, 3)
    expect(rs[0]!.oneRMEstimado).toBeCloseTo(103, 3)
  })

  test('personalMvt ignora semanas sem máximo', () => {
    expect(personalMvt([null, null])).toBeNull()
    expect(personalMvt([{ load: 1, v: 0.2, seriesId: 'a', repIndex: 0 }, null, { load: 1, v: 0.3, seriesId: 'b', repIndex: 0 }])).toEqual({ valor: 0.25, semanas: 2 })
  })

  test('cargas de referência: só as repetidas em 2+ semanas, com a diferença entre a última e a primeira', () => {
    const weeks = [W('w1', '2026-10'), W('w2', '2026-11'), W('w3', '2026-12')]
    const series = [ser('w1', 80, [0.50]), ser('w1', 100, [0.30]), ser('w2', 80, [0.55]), ser('w2', 110, [0.2]), ser('w3', 80, [0.60]), ser('w3', 100, [0.33]), ser('w3', 100, [0.2], { falhada: true })]
    const rs = weekResults(series, weeks, 'a1', 'supino')
    const ref = referenceLoads(series, rs)
    expect(ref.map(r => r.load)).toEqual([80, 100]) // 110 só apareceu num mês
    expect(ref[0]!.v).toEqual([0.5, 0.55, 0.6])
    expect(ref[0]!.diff).toBeCloseTo(0.1, 6)
    expect(ref[0]!.diffPct).toBeCloseTo(20, 6)
    expect(ref[1]!.v).toEqual([0.3, null, 0.33]) // a tentativa falhada de 100 kg não entra
    expect(ref[1]!.diffPct).toBeCloseTo(10, 6)
  })
})

import { findWeek, monthOf, weekNameFor } from '../../src/analysis/testWeeks'
describe('semana de testes: nome e mês', () => {
  test('o nome proposto vem do mês', () => {
    expect(weekNameFor('2026-12')).toBe('Testes · dezembro 2026')
    expect(weekNameFor('2027-01')).toBe('Testes · janeiro 2027')
  })
  test('mês de uma data em hora local', () => expect(monthOf(new Date(2027, 0, 31, 23, 59))).toBe('2027-01'))
  test('a semana encontra-se pelo nome, sem distinguir maiúsculas nem espaços a mais', () => {
    const ws = [W('w1', '2026-12')]
    expect(findWeek(ws, '  testes · 2026-12 ')?.id).toBe('w1')
    expect(findWeek(ws, 'Testes · 2027-01')).toBeUndefined()
  })
})

import { diffTrend } from '../../src/analysis/testWeeks'
describe('1RM estimado contra o real', () => {
  test('diferença em kg e %, perfil dos aquecimentos e evolução mês a mês', () => {
    const weeks = [W('w1', '2026-10'), W('w2', '2026-11')]
    // reta 1,2 − 0,01·L, mvt de referência 0,17 ⇒ estimado 103; real 100 ⇒ +3 kg (+3 %)
    const mk = (w: string, real: number) => [50, 60, 70, 80].map(l => ser(w, l, [line(l)])).concat([ser(w, real, [0.2])])
    const rs = weekResults([...mk('w1', 100), ...mk('w2', 98)], weeks, 'a1', 'supino')
    expect(rs[0]!.perfil!.a).toBeCloseTo(1.2, 6)
    expect(rs[0]!.perfil!.b).toBeCloseTo(-0.01, 6)
    expect(rs[0]!.diff!.kg).toBeCloseTo(3, 3)
    expect(rs[0]!.diff!.pct).toBeCloseTo(3, 3)
    // 2.ª semana: velocidade mínima pessoal 0,2 ⇒ estimado 100; real 98 ⇒ +2 kg (+2,04 %)
    expect(rs[1]!.diff!.kg).toBeCloseTo(2, 3)
    expect(rs[1]!.diff!.pct).toBeCloseTo(200 / 98, 3)
    const t = diffTrend(rs)
    expect(t[0]).toBeNull()
    expect(t[1]).toBeCloseTo(200 / 98 - 3, 3)
  })
  test('sem perfil (menos de 3 cargas) não há estimativa nem diferença', () => {
    const [r] = weekResults([ser('w1', 60, [0.6]), ser('w1', 100, [0.2])], [W('w1', '2026-12')], 'a1', 'supino')
    expect(r!.perfil).toBeNull()
    expect(r!.diff).toBeNull()
  })
})

describe('velocidade mínima pessoal: repetição máxima rápida demais', () => {
  const mk = (id: string, kg: number, v: number, semana: string, ex: 'agach' | 'supino' | 'arranque' = 'agach') =>
    ({ id, atletaId: 'a1', sessaoId: 'd', exercicio: ex, cargaKg: kg, semanaId: semana, reps: [{ mpv: v, pv: v + 0.2, mv: v } as never] }) as never
  const wk = (id: string, mes: string) => ({ id, nome: id, mes })

  test('0,52 m/s no agachamento não entra; 0,40 entra (limite 0,45); supino limite 0,35', () => {
    const w = [wk('w1', '2026-11'), wk('w2', '2026-12')]
    const [a, b] = weekResults([mk('s1', 100, 0.52, 'w1'), mk('s2', 110, 0.4, 'w2')], w, 'a1', 'agach')
    expect(a!.mvtMax).toBeNull()
    expect(b!.mvt).toMatchObject({ origem: 'referencia' }) // a semana anterior não conta
    const [c, d] = weekResults([mk('s1', 100, 0.4, 'w1'), mk('s2', 110, 0.4, 'w2')], w, 'a1', 'agach')
    expect(c!.mvtMax).not.toBeNull()
    expect(d!.mvt).toMatchObject({ origem: 'pessoal', semanas: 1 })
    const [e, f] = weekResults([mk('s1', 60, 0.4, 'w1', 'supino'), mk('s2', 70, 0.3, 'w2', 'supino')], w, 'a1', 'supino')
    expect(e!.mvtMax).toBeNull() // 0,4 > 0,35 no supino
    expect(f!.mvt).toMatchObject({ origem: 'referencia' })
  })
})

describe('1RM estimado com margem, como se mostra', () => {
  const pts = (...l: number[]) => l.map(load => ({ load, v: 0.5 }))
  const max = { load: 100, v: 0.3, seriesId: 'x', repIndex: 0 }
  test('fiável, pouco fiável com conselho, e sem número quando não diz nada', () => {
    expect(oneRMText({ oneRMEstimado: 88.4, margem: 5.8, warmups: pts(40, 60, 80), max })).toEqual({ text: '88 kg ± 6', weak: false, advice: '' })
    const w = oneRMText({ oneRMEstimado: 88, margem: 12, warmups: pts(70, 75, 80), max })!
    expect(w.text).toBe('88 kg ± 12'); expect(w.weak).toBe(true); expect(w.advice).toContain('por volta de 50% do máximo')
    expect(oneRMText({ oneRMEstimado: 88, margem: 12, warmups: pts(45, 50, 55), max })!.advice).not.toContain('50% do máximo') // já há uma série leve
    for (const [e, m] of [[88, 50], [88, Infinity], [88, NaN], [-20, 3], [0, 3]] as const) expect(oneRMText({ oneRMEstimado: e, margem: m, warmups: pts(70, 75, 80), max }), `${e} ± ${m}`).toMatchObject({ text: null, weak: true })
    expect(oneRMText({ oneRMEstimado: null, margem: null, warmups: [], max })).toBeNull()
  })
})
