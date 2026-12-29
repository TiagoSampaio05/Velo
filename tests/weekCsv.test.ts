import { expect, test } from 'vitest'
import { weekToCsv } from '../src/storage/csv'
import type { Series, TestWeek } from '../src/storage/model'
import type { Rep } from '../src/analysis/lift'

const rep = (mpv: number): Rep => ({ s: 0, e: 1, pk: 0, pe: 1, mv: 0.5, mpv, pv: 0.9, tpv: 0, dur: 1, disp: 0.4, fm: 1000, fp: 1200, pm: 500, pp: 700 })
const base = { atletaId: 'a1', sessaoId: 'd1', exercicio: 'supino' as const, vista: 'lado' as const, fpsFicheiro: 60, fatorCamaraLenta: 1, metrosPorPixel: 0.001, versaoAlgoritmo: 3, trajetoria: { t: [], x: [], y: [], confianca: [] } }
const week: TestWeek = { id: 'w1', nome: 'Testes · dezembro 2026', mes: '2026-12' }

test('CSV da semana: uma linha por repetição, tentativa válida ou falhada, e a repetição máxima assinalada', () => {
  const series: Series[] = [
    { ...base, id: 's1', cargaKg: 100, reps: [rep(0.3), rep(0.35)], semanaId: 'w1' },
    { ...base, id: 's2', cargaKg: 110, reps: [rep(0.12)], semanaId: 'w1', falhada: true },
    { ...base, id: 's3', cargaKg: 120, reps: [], semanaId: 'w1', falhada: true, verificar: ['x; y'] },
  ]
  const csv = weekToCsv(week, series, [{ id: 'a1', nome: 'Ana' }], [{ id: 'd1', data: '2026-12-10' }], { seriesId: 's1', repIndex: 1 }, '88 kg ± 6')
  const lines = csv.replace('﻿', '').trim().split('\r\n')
  expect(csv.startsWith('﻿')).toBe(true)
  expect(lines[0]).toContain('semana;mes;atleta;data;exercicio;carga_kg;tentativa;repeticao_maxima')
  expect(lines).toHaveLength(1 + 2 + 1 + 1) // cabeçalho, 2 reps, 1 rep falhada, 1 linha da tentativa sem repetições
  const rows = lines.slice(1).map(l => l.split(';'))
  expect(rows[0]!.slice(0, 9)).toEqual(['Testes · dezembro 2026', '2026-12', 'Ana', '2026-12-10', 'supino', '100,0', 'valida', 'nao', '1'])
  expect(rows[1]!.slice(6, 9)).toEqual(['valida', 'sim', '2']) // a melhor repetição da carga máxima válida
  expect(rows[2]!.slice(5, 8)).toEqual(['110,0', 'falhada', 'nao'])
  expect(rows[3]!.slice(5, 9)).toEqual(['120,0', 'falhada', 'nao', ''])
  // a coluna nova vai no fim, em todas as linhas, e nenhuma linha fica desalinhada
  expect(lines[0]!.endsWith(';sem_video;1rm_estimado')).toBe(true)
  for (const l of lines.slice(1)) expect(l.endsWith(';nao;88 kg ± 6')).toBe(true)
  for (const r of rows.slice(0, 3)) expect(r).toHaveLength(lines[0]!.split(';').length)
  expect(lines[4]).toContain('"x; y"') // o ';' do motivo vem escapado
})
