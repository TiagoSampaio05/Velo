import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { weekResults } from '../src/analysis/testWeeks'
import { exportBackup } from '../src/storage/backup'
import { seriesToCsv } from '../src/storage/csv'
import { commitRemoval, emptiedWeeks, weeksOf } from '../src/storage/remove'
import { openRepo } from '../src/storage/repo'
import type { Series, TestWeek } from '../src/storage/model'
import type { Rep } from '../src/analysis/lift'

const rep = (mpv: number): Rep => ({ s: 0, e: 10, pk: 5, pe: 8, mv: mpv, mpv, pv: mpv + 0.2, tpv: 0.3, dur: 1, disp: 0.5, fm: 1000, fp: 1200, pm: 500, pp: 700 })
const mk = (id: string, kg: number, v: number, semanaId = 'w1', sessaoId = 'd1'): Series => ({ id, atletaId: 'a1', sessaoId, exercicio: 'agach', cargaKg: kg, vista: 'lado', fpsFicheiro: 60, fatorCamaraLenta: 1, metrosPorPixel: 0.001, versaoAlgoritmo: 3, trajetoria: { t: [], x: [], y: [], confianca: [] }, reps: [rep(v)], semanaId })
const week: TestWeek = { id: 'w1', nome: 'Testes · dezembro 2026', mes: '2026-12' }
// aquecimentos que não estão em linha reta (para o perfil mudar quando se tira um) e a carga máxima
const all = [mk('s60', 60, 0.95), mk('s70', 70, 0.78), mk('s80', 80, 0.74), mk('s90', 90, 0.55), mk('s100', 100, 0.45)]

test('apagar um aquecimento da semana muda o perfil e o 1RM estimado; sem 3 cargas deixa de haver estimativa', () => {
  const before = weekResults(all, [week], 'a1', 'agach')[0]!
  const after = weekResults(all.filter(s => s.id !== 's60'), [week], 'a1', 'agach')[0]!
  expect(before.oneRMEstimado).not.toBeNull()
  expect(after.oneRMEstimado).not.toBeNull()
  expect(Math.abs(after.oneRMEstimado! - before.oneRMEstimado!)).toBeGreaterThan(0.5)
  expect(after.perfil!.r2).not.toBeCloseTo(before.perfil!.r2, 3)
  expect(after.attempts).toHaveLength(4)
  const two = weekResults(all.filter(s => s.id === 's100' || s.id === 's90'), [week], 'a1', 'agach')[0]!
  expect(two.oneRMEstimado).toBeNull()
})

test('semanas afetadas e semanas que ficam vazias', () => {
  const other = mk('x1', 50, 1, 'w2'), w2: TestWeek = { id: 'w2', nome: 'Outra', mes: '2026-11' }
  const series = [...all, other]
  expect(weeksOf(series, [week, w2], ['s60']).map(w => w.id)).toEqual(['w1'])
  expect(emptiedWeeks(series, [week, w2], ['s60'])).toEqual([])
  expect(emptiedWeeks(series, [week, w2], all.map(s => s.id)).map(w => w.id)).toEqual(['w1'])
  expect(emptiedWeeks(series, [week, w2], ['x1']).map(w => w.id)).toEqual(['w2'])
  expect(emptiedWeeks([], [week], [])).toEqual([]) // uma semana sem séries nunca "fica" vazia
})

test('apagar de vez: sai da base, da cópia de segurança e do CSV; a sessão só sai se mais nada a usa; o atleta fica', async () => {
  const repo = await openRepo('rm-' + Math.random(), indexedDB)
  await repo.put('athletes', { id: 'a1', nome: 'Ana' })
  await repo.put('sessions', { id: 'd1', data: '2026-12-10' })
  await repo.put('sessions', { id: 'd2', data: '2026-12-11' })
  await repo.put('weeks', week)
  for (const s of all) await repo.put('series', s)
  await repo.put('series', mk('t1', 40, 1, undefined as unknown as string, 'd2'))
  await repo.put('drops', { id: 'q1', sessaoId: 'd2', data: '2026-12-11T10:00:00Z', distanciaRefM: 1, fatorCamaraLenta: 1, fpsFicheiro: 60, metrosPorPixel: 0.001, gMs2: 9.8, erroPct: 0.1, fatorSugerido: 1, velocidadeImpactoMs: 4, alturaM: 1 } as never)

  await commitRemoval(repo, { seriesIds: ['s60'], dropIds: [], weekIds: [] })
  expect((await repo.all('series')).map(s => s.id)).not.toContain('s60')
  expect(await repo.get('sessions', 'd1')).toBeTruthy() // ainda há séries nessa sessão

  await commitRemoval(repo, { seriesIds: ['t1'], dropIds: ['q1'], weekIds: [] })
  expect(await repo.get('sessions', 'd2')).toBeUndefined() // ninguém a usa
  await commitRemoval(repo, { seriesIds: ['s70', 's80', 's90', 's100'], dropIds: [], weekIds: ['w1'] })
  expect(await repo.all('weeks')).toEqual([])
  expect(await repo.all('sessions')).toEqual([])
  expect((await repo.all('athletes')).map(a => a.id)).toEqual(['a1'])

  const b = await exportBackup(repo, 'x')
  const refs = new Set([...b.dados.series.map(s => s.id), ...b.dados.drops.map(d => d.id)])
  expect(refs.size).toBe(0)
  expect(seriesToCsv(b.dados.series, b.dados.athletes, b.dados.sessions).trim().split('\r\n')).toHaveLength(1) // só o cabeçalho
})
