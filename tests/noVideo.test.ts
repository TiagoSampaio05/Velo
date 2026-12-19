import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { personalMvt, referenceLoads, weekResults } from '../src/analysis/testWeeks'
import { seriesToCsv, weekToCsv } from '../src/storage/csv'
import type { Athlete, Series, TestWeek } from '../src/storage/model'
import { noVideoSeries, parseResultsCsv, planImport, weeksNeedingMonth } from '../src/storage/noVideo'
import type { Rep } from '../src/analysis/lift'

const rep = (mpv: number): Rep => ({ s: 0, e: 1, pk: 0, pe: 1, mv: mpv, mpv, pv: mpv * 1.6, tpv: 0, dur: 1, disp: 0.5, fm: 0, fp: 0, pm: 0, pp: 0 })
let n = 0
const vid = (week: string, load: number, v: number, ex: Series['exercicio'] = 'supino'): Series => ({
  id: `v${++n}`, atletaId: 'a1', sessaoId: 'd', exercicio: ex, cargaKg: load, vista: 'lado', fpsFicheiro: 60, fatorCamaraLenta: 1, metrosPorPixel: 0.001, versaoAlgoritmo: 1,
  trajetoria: { t: [], x: [], y: [], confianca: [] }, reps: [rep(v)], semanaId: week })
const nov = (week: string, load: number, falhada = false, ex: Series['exercicio'] = 'supino'): Series =>
  noVideoSeries({ atletaId: 'a1', exercicio: ex, semanaId: week, mes: '2026-12', cargaKg: load, falhada }, `nv${++n}`)
const W = (id: string, mes: string): TestWeek => ({ id, nome: `Semana ${mes}`, mes })
const line = (load: number) => 1.2 - 0.01 * load // v = 1,2 − 0,01·carga

describe('resultado sem vídeo nas semanas de testes', () => {
  test('conta para a carga máxima e o 1RM real; o perfil e o 1RM estimado só usam as séries com vídeo', () => {
    const series = [vid('w1', 60, line(60)), vid('w1', 80, line(80)), vid('w1', 100, line(100)), nov('w1', 110)]
    const [r] = weekResults(series, [W('w1', '2026-12')], 'a1', 'supino')
    expect(r!.max).toMatchObject({ load: 110, v: null, repIndex: null })
    expect(r!.warmups.map(p => p.load)).toEqual([60, 80, 100]) // o 110 sem vídeo não é ponto do perfil
    expect(r!.perfil).not.toBeNull()
    expect(r!.attempts.find(a => a.load === 110)).toMatchObject({ v: null, semVideo: true, falhada: false })
  })

  test('não entra na velocidade da repetição máxima nem na velocidade mínima pessoal', () => {
    const [r] = weekResults([vid('w1', 80, 0.3), nov('w1', 90)], [W('w1', '2026-12')], 'a1', 'supino')
    expect(r!.max!.v).toBeNull()
    expect(r!.mvtMax).toBeNull()
    expect(personalMvt([r!.max])).toBeNull()
    // a semana seguinte usa a mínima de referência (0,17), não uma "pessoal" inventada pela carga sem vídeo
    const res = weekResults([vid('w1', 80, 0.3), nov('w1', 90), vid('w2', 60, 0.5), vid('w2', 70, 0.4), vid('w2', 80, 0.3)], [W('w1', '2026-11'), W('w2', '2026-12')], 'a1', 'supino')
    expect(res[1]!.mvt).toMatchObject({ origem: 'referencia' })
  })

  test('com vídeo e sem vídeo à mesma carga máxima, a velocidade vem do que tem vídeo', () => {
    const [r] = weekResults([nov('w1', 100), vid('w1', 100, 0.2)], [W('w1', '2026-12')], 'a1', 'supino')
    expect(r!.max).toMatchObject({ load: 100, v: 0.2, repIndex: 0 })
  })

  test('uma tentativa falhada sem vídeo nunca é a máxima; uma semana só sem vídeo dá carga e mais nada', () => {
    const [r] = weekResults([nov('w1', 90), nov('w1', 100, true)], [W('w1', '2026-12')], 'a1', 'supino')
    expect(r!.max).toMatchObject({ load: 90, v: null })
    expect(r!.attempts.find(a => a.load === 100)!.falhada).toBe(true)
    expect(r!.warmups).toEqual([])
    expect(r!.perfil).toBeNull(); expect(r!.oneRMEstimado).toBeNull(); expect(r!.diff).toBeNull()
  })

  test('não entra nas cargas de referência (só há velocidade onde há vídeo)', () => {
    const series = [vid('w1', 80, 0.3), vid('w2', 80, 0.35), nov('w1', 90), nov('w2', 90)]
    const res = weekResults(series, [W('w1', '2026-11'), W('w2', '2026-12')], 'a1', 'supino')
    expect(referenceLoads(series, res).map(r => r.load)).toEqual([80])
  })

  test('CSV geral e CSV da semana trazem o resultado sem vídeo, com as colunas alinhadas', () => {
    const s = nov('w1', 90)
    const all = seriesToCsv([vid('w1', 80, 0.3), s], [{ id: 'a1', nome: 'Ana' }], [{ id: 'd', data: '2026-12-10' }, { id: s.sessaoId, data: s.sessaoId }]).replace('﻿', '').trim().split('\r\n')
    const cols = all[0]!.split(';').length
    expect(all[0]!.endsWith(';sem_video')).toBe(true)
    expect(all.every(l => l.split(';').length === cols)).toBe(true)
    expect(all[1]!.endsWith(';nao')).toBe(true)
    expect(all[2]!.split(';').slice(0, 4)).toEqual(['Ana', '2026-12-01', 'supino', '90,0']); expect(all[2]!.endsWith(';sim')).toBe(true)
    const wk = weekToCsv(W('w1', '2026-12'), [vid('w1', 80, 0.3), s, { ...vid('w1', 95, 0.1), reps: [] }], [{ id: 'a1', nome: 'Ana' }], [{ id: 'd', data: '2026-12-10' }], { seriesId: s.id, repIndex: null }).replace('﻿', '').trim().split('\r\n')
    const wcols = wk[0]!.split(';').length
    expect(wk.every(l => l.split(';').length === wcols)).toBe(true) // inclui a tentativa sem repetições, que antes levava uma coluna a mais
    const row = wk.find(l => l.includes(';90,0;'))!.split(';')
    expect(row.slice(6, 8)).toEqual(['valida', 'sim']); expect(row[row.length - 1]).toBe('sim')
  })
})

const HEAD = 'atleta;exercicio;semana;mes;carga_kg;falhada\n'
const have = (): { athletes: Athlete[]; weeks: TestWeek[]; series: Series[] } => ({ athletes: [], weeks: [], series: [] })
let k = 0
const mk = () => `id${++k}`

describe('importar resultados de CSV', () => {
  test('lê vírgula e ponto decimais, maiúsculas e acentos, e os nomes de exercício da folha', () => {
    const p = parseResultsCsv(HEAD + 'Ana;MEIO AGACHAMENTO;Mesociclo I;2026-10;170,5;não\nAna;1/2 Agachamento;Mesociclo I;2026-10;160.5;Nao\nAna;Metida ao peito;Mesociclo I;2026-10;60;sim\nAna;Metida;Mesociclo I;2026-10;62;\nAna;ARREMESSO;Mesociclo I;2026-10;70;n\nAna;Arranque;Mesociclo I;2026-10;55;nao\nAna;Supino;Mesociclo I;2026-10;80;nao\nAna;Agachamento;Mesociclo I;2026-10;100;nao')
    expect(p.errors).toEqual([])
    expect(p.rows.map(r => [r.exercicio, r.cargaKg, r.falhada])).toEqual([['meioAgach', 170.5, false], ['meioAgach', 160.5, false], ['metida', 60, true], ['metida', 62, false], ['arremesso', 70, false], ['arranque', 55, false], ['supino', 80, false], ['agach', 100, false]])
  })

  test('Peso Morto, 1/4 Agachamento e Pull Over ficam ignorados, não são erro', () => {
    const p = parseResultsCsv(HEAD + 'Ana;Peso Morto;M I;2026-10;100;nao\nAna;1/4 Agachamento;M I;2026-10;200;nao\nAna;Pull Over;M I;2026-10;50;nao\nAna;Supino;M I;2026-10;80;nao')
    expect(p.errors).toEqual([]); expect(p.ignored.map(i => i.exercicio)).toEqual(['Peso Morto', '1/4 Agachamento', 'Pull Over']); expect(p.rows).toHaveLength(1)
  })

  test('erros por linha (exercício desconhecido, carga, falhada, mês, falta de colunas); com erros não se importa nada', () => {
    const p = parseResultsCsv(HEAD + 'Ana;Agachmento;M I;2026-10;100;nao\nAna;Supino;M I;2026-13;80;nao\nAna;Supino;M I;2026-10;oitenta;nao\nAna;Supino;M I;2026-10;80;talvez\n;Supino;M I;2026-10;80;nao\nAna;Supino;M I;2026-10;80;nao')
    expect(p.errors.map(e => e.line)).toEqual([2, 3, 4, 5, 6])
    expect(p.errors[0]!.msg).toContain('Agachmento'); expect(p.rows).toHaveLength(1)
    expect(parseResultsCsv('nome;peso\nx;1').errors[0]).toMatchObject({ line: 1 })
    expect(parseResultsCsv('').errors).toHaveLength(1)
  })

  test('cria os atletas e as semanas que faltam; semana sem mês pede o mês', () => {
    const p = parseResultsCsv(HEAD + 'Ana;Supino;Mesociclo I;;80;nao\nAna;Supino;Mesociclo II;2026-11;85;nao')
    expect(weeksNeedingMonth(p.rows, [])).toEqual(['Mesociclo I'])
    expect(() => planImport(p, have(), {}, mk)).toThrow(/Mesociclo I/)
    const plan = planImport(p, have(), { 'Mesociclo I': '2026-10' }, mk)
    expect(plan.resumo).toEqual({ atletas: 1, atletasNovos: 1, semanas: 2, semanasNovas: 2, resultados: 2, ignorados: 0 })
    expect(plan.weeks.map(w => [w.nome, w.mes])).toEqual([['Mesociclo I', '2026-10'], ['Mesociclo II', '2026-11']])
    expect(plan.series.every(s => s.semVideo && s.reps.length === 0)).toBe(true)
    // uma semana que já existe (mesmo nome, sem maiúsculas) não pede o mês e não se cria outra
    const existing = have(); existing.weeks.push({ id: 'W', nome: 'mesociclo i', mes: '2026-10' })
    expect(weeksNeedingMonth(p.rows, existing.weeks)).toEqual([])
    expect(planImport(p, existing, {}, mk).weeks.map(w => w.nome)).toEqual(['Mesociclo II'])
  })

  test('importar duas vezes o mesmo ficheiro não duplica', () => {
    const text = HEAD + 'Ana;Supino;Mesociclo I;2026-10;80;nao\nAna;Supino;Mesociclo I;2026-10;80;nao\nAna;Agachamento;Mesociclo I;2026-10;100;nao'
    const first = planImport(parseResultsCsv(text), have(), {}, mk)
    expect(first.resumo.resultados).toBe(2) // nem dentro do ficheiro se repete
    const again = planImport(parseResultsCsv(text), { athletes: first.athletes, weeks: first.weeks, series: first.series }, {}, mk)
    expect(again.series).toEqual([]); expect(again.duplicados).toBe(3); expect(again.athletes).toEqual([]); expect(again.weeks).toEqual([])
  })

  test('o ficheiro real de docs/dados importa 16 resultados e 0 erros', () => {
    const p = parseResultsCsv(readFileSync('docs/dados/testes-tiago-2026-27.csv', 'utf8'))
    expect(p.errors).toEqual([]); expect(p.rows).toHaveLength(16)
    const plan = planImport(p, have(), {}, mk)
    expect(plan.resumo).toEqual({ atletas: 1, atletasNovos: 1, semanas: 3, semanasNovas: 3, resultados: 16, ignorados: 0 })
    // evolução de out a dez do agachamento: 105, 120, 110
    const a = plan.athletes[0]!.id
    const res = weekResults(plan.series, plan.weeks, a, 'agach')
    expect(res.map(r => [r.week.mes, r.max!.load, r.max!.v])).toEqual([['2026-10', 105, null], ['2026-11', 120, null], ['2026-12', 110, null]])
    expect(weekResults(plan.series, plan.weeks, a, 'meioAgach').map(r => r.max!.load)).toEqual([170, 190, 175])
  })
})
