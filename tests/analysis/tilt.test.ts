import { expect, test } from 'vitest'
import { plausibilityIssues } from '../../src/analysis/plausibility'
import { maxTilt, resampleTilt } from '../../src/analysis/tilt'
import { seriesToCsv } from '../../src/storage/csv'
import type { Series } from '../../src/storage/model'

test('inclinação: reamostra (mm → cm) por interpolação linear e o máximo de uma subida é em módulo', () => {
  const s = [{ t: 0, tilt: 0 }, { t: 1, tilt: 20 }, { t: 2, tilt: -30 }]
  const r = resampleTilt(s, [0, 0.5, 1, 1.5, 2])
  expect(r).toEqual([0, 1, 2, -0.5, -3])
  expect(maxTilt(r, { s: 0, e: 3 })).toBe(2)
  expect(maxTilt(r, { s: 2, e: 4 })).toBe(3)
  expect(resampleTilt([{ t: 0 }], [0, 1])).toEqual([0, 0]) // vista de lado: sem inclinação
})

test('alturas dos discos diferentes em mais de 10% (de frente): a análise fica a verificar', () => {
  expect(plausibilityIssues('agach', [], 0, null, 0.04)).toEqual([])
  expect(plausibilityIssues('agach', [], 0, null, 0.14).join()).toContain('não está de frente para a câmara')
})

test('CSV: a vista e a inclinação máxima vão no fim de cada linha (antes de sem_video)', () => {
  const rep = { s: 0, e: 1, pk: 0, pe: 1, mv: 0.5, mpv: 0.5, pv: 0.8, tpv: 0, dur: 1, disp: 0.5, fm: 0, fp: 0, pm: 0, pp: 0 }
  const mk = (vista: 'lado' | 'frente', incl?: number) => ({ id: 's', atletaId: 'a', sessaoId: 'd', exercicio: 'agach', cargaKg: 100, vista, fpsFicheiro: 60, fatorCamaraLenta: 1, metrosPorPixel: 0.001, versaoAlgoritmo: 3, trajetoria: { t: [], x: [], y: [], confianca: [] }, reps: [{ ...rep, ...(incl === undefined ? {} : { incl }) }] }) as Series
  const rows = seriesToCsv([mk('lado'), mk('frente', 2.84)], [{ id: 'a', nome: 'A' }], [{ id: 'd', data: '2026-12-18' }]).split('\r\n')
  expect(rows[0]!.endsWith(';vista;inclinacao_max_cm;sem_video')).toBe(true)
  expect(rows[1]!.endsWith(';lado;;nao')).toBe(true)
  expect(rows[2]!.endsWith(';frente;2,8;nao')).toBe(true)
})
