import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { backupFileName, exportBackup, importBackup, parseBackup, previewImport } from '../src/storage/backup'
import { openRepo } from '../src/storage/repo'
import type { Series } from '../src/storage/model'
import type { Rep } from '../src/analysis/lift'

const rep: Rep = { s: 0, e: 10, pk: 5, pe: 8, mv: 0.5, mpv: 0.6, pv: 0.8, tpv: 0.3, dur: 1, disp: 0.5, fm: 1200, fp: 1500, pm: 700, pp: 900 }
const serie = (id: string, atletaId = 'a1', cargaKg = 100): Series => ({
  id, atletaId, sessaoId: '2026-12-17', exercicio: 'agach', cargaKg, vista: 'lado', fpsFicheiro: 60, fatorCamaraLenta: 1,
  metrosPorPixel: 0.003, versaoAlgoritmo: 1, trajetoria: { t: [0, 0.1], x: [1, 2], y: [3, 4], confianca: [1, 0.9] }, reps: [rep],
})

async function filled(name: string) {
  const r = await openRepo(name, indexedDB)
  await r.put('athletes', { id: 'a1', nome: 'Ana' })
  await r.put('sessions', { id: '2026-12-17', data: '2026-12-17' })
  await r.put('series', serie('s1'))
  await r.put('series', serie('s2', 'a1', 80))
  return r
}

test('cópia: exportar e restaurar numa base vazia devolve exatamente os mesmos dados', async () => {
  const a = await filled('bk-a')
  const text = JSON.stringify(await exportBackup(a, '0.2.0', new Date('2026-12-17T10:00:00Z')))
  const b = await openRepo('bk-b', indexedDB)
  const rep = await importBackup(b, parseBackup(text))
  expect(rep.series).toEqual({ novos: 2, substituidos: 0 })
  expect(await b.all('series')).toEqual(await a.all('series'))
  expect(await b.all('athletes')).toEqual([{ id: 'a1', nome: 'Ana' }])
  expect(JSON.parse(text)).toMatchObject({ formato: 'velo-backup', versao: 2, appVersao: '0.2.0', exportadoEm: '2026-12-17T10:00:00.000Z' })
})

test('cópia: restaurar junta (novos acrescentados, mesmo id substituído) e nunca apaga', async () => {
  const a = await filled('bk-c')
  const b = await openRepo('bk-d', indexedDB)
  await b.put('series', { ...serie('s1'), cargaKg: 999 }) // mesmo id, valor diferente
  await b.put('series', serie('s9')) // só existe aqui
  const bk = parseBackup(JSON.stringify(await exportBackup(a, 'x')))
  expect((await previewImport(b, bk)).series).toEqual({ novos: 1, substituidos: 1 })
  await importBackup(b, bk)
  const all = await b.all('series')
  expect(all.map(s => s.id).sort()).toEqual(['s1', 's2', 's9'])
  expect(all.find(s => s.id === 's1')!.cargaKg).toBe(100)
})

test('cópia: ficheiros inválidos são recusados com mensagem clara, sem escrever nada', async () => {
  expect(() => parseBackup('isto não é json')).toThrow(/JSON válido/)
  expect(() => parseBackup('{"formato":"outra"}')).toThrow(/não é uma cópia da Velo/)
  expect(() => parseBackup('{"formato":"velo-backup","versao":99,"dados":{}}')).toThrow(/mais recente/)
  expect(() => parseBackup('{"formato":"velo-backup","versao":1,"dados":{"athletes":[{"id":"a"}]}}')).toThrow(/sem nome|não tem nome/)
  expect(() => parseBackup('{"formato":"velo-backup","versao":1,"dados":{"series":[{"id":"s"}]}}')).toThrow(/incompleta/)
  expect(() => parseBackup('{"formato":"velo-backup","versao":1,"dados":{"athletes":[{"id":"a","nome":"x"},{"id":"a","nome":"y"}]}}')).toThrow(/repetido/)
  expect(() => parseBackup('{"formato":"velo-backup","versao":1,"dados":{"athletes":5}}')).toThrow(/lista/)
  // uma cópia sem alguns arquivos (por exemplo sem testes de queda) é válida
  expect(parseBackup('{"formato":"velo-backup","versao":1,"dados":{}}').dados.drops).toEqual([])
})

test('cópia: nome do ficheiro com a data', () => {
  expect(backupFileName(new Date('2026-12-17T23:59:00Z'))).toBe('velo-copia-2026-12-17.json')
})

import { athleteLabels } from '../src/storage/athletes'
import { summarizeImport } from '../src/storage/backup'
import type { TestWeek } from '../src/storage/model'

/** Telemóvel de um atleta: o seu próprio banco, com atleta, uma semana de testes (id próprio) e duas séries (uma de teste). */
async function phone(name: string, athleteId: string, athleteName: string, weekId: string, seriesIds: [string, string]) {
  const r = await openRepo(name, indexedDB)
  const week: TestWeek = { id: weekId, nome: 'Testes · dezembro 2026', mes: '2026-12' }
  await r.put('athletes', { id: athleteId, nome: athleteName })
  await r.put('sessions', { id: '2026-12-17', data: '2026-12-17' })
  await r.put('weeks', week)
  await r.put('series', { ...serie(seriesIds[0], athleteId, 80) })
  await r.put('series', { ...serie(seriesIds[1], athleteId, 100), semanaId: weekId })
  return r
}

test('treinador: dois "João" de telemóveis diferentes não se misturam (juntam-se pelo id, não pelo nome)', async () => {
  const a = await phone('ph-a', 'joao-A', 'João', 'wA', ['a1', 'a2'])
  const b = await phone('ph-b', 'joao-B', 'João', 'wB', ['b1', 'b2'])
  const coach = await openRepo('coach-1', indexedDB)
  await importBackup(coach, parseBackup(JSON.stringify(await exportBackup(a, 'x'))))
  const bk = parseBackup(JSON.stringify(await exportBackup(b, 'x')))
  const por = await summarizeImport(coach, bk)
  expect(por).toHaveLength(1)
  expect(por[0]).toMatchObject({ id: 'joao-B', nome: 'João', novo: true, mesmoNomeOutroId: true, novas: 2, substituidas: 0, testes: 1 })
  await importBackup(coach, bk)
  const atletas = await coach.all('athletes')
  expect(atletas.map(x => x.id).sort()).toEqual(['joao-A', 'joao-B'])
  const series = await coach.all('series')
  expect(series.filter(s => s.atletaId === 'joao-A').map(s => s.id).sort()).toEqual(['a1', 'a2'])
  expect(series.filter(s => s.atletaId === 'joao-B').map(s => s.id).sort()).toEqual(['b1', 'b2'])
  // mostram-se com referências diferentes
  const lab = athleteLabels(atletas)
  expect(lab.get('joao-A')).not.toBe(lab.get('joao-B'))
  expect(lab.get('joao-A')).toMatch(/^João · ref\. /)
})

test('treinador: a semana de testes com o mesmo nome (ids diferentes em cada telemóvel) junta-se numa só', async () => {
  const a = await phone('ph-c', 'ana', 'Ana', 'wC', ['c1', 'c2'])
  const b = await phone('ph-d', 'rui', 'Rui', 'wD', ['d1', 'd2'])
  const coach = await openRepo('coach-2', indexedDB)
  await importBackup(coach, parseBackup(JSON.stringify(await exportBackup(a, 'x'))))
  const rep = await importBackup(coach, parseBackup(JSON.stringify(await exportBackup(b, 'x'))))
  expect(rep.weeks).toEqual({ novos: 0, substituidos: 0 }) // não acrescenta uma segunda semana
  const weeks = await coach.all('weeks')
  expect(weeks).toHaveLength(1)
  const test = (await coach.all('series')).filter(s => s.semanaId)
  expect(test.map(s => s.id).sort()).toEqual(['c2', 'd2'])
  expect(new Set(test.map(s => s.semanaId))).toEqual(new Set([weeks[0]!.id]))
})

test('treinador: importar a mesma cópia duas vezes substitui, não duplica, e o resumo por atleta diz quantas', async () => {
  const a = await phone('ph-e', 'eva', 'Eva', 'wE', ['e1', 'e2'])
  const coach = await openRepo('coach-3', indexedDB)
  const bk = parseBackup(JSON.stringify(await exportBackup(a, 'x')))
  expect((await summarizeImport(coach, bk))[0]).toMatchObject({ nome: 'Eva', novo: true, novas: 2, substituidas: 0, testes: 1, semanas: ['Testes · dezembro 2026'] })
  await importBackup(coach, bk)
  const again = (await summarizeImport(coach, bk))[0]!
  expect(again).toMatchObject({ novo: false, mesmoNomeOutroId: false, novas: 0, substituidas: 2 })
  await importBackup(coach, bk)
  expect(await coach.all('series')).toHaveLength(2)
  expect(await coach.all('weeks')).toHaveLength(1)
})

test('cópias da versão 1 (sem semanas de testes) continuam a abrir', async () => {
  const v1 = JSON.stringify({ formato: 'velo-backup', versao: 1, exportadoEm: '2026-12-01', appVersao: '0.2.0', dados: { athletes: [{ id: 'a', nome: 'Ana' }], series: [serie('v1s')] } })
  const bk = parseBackup(v1)
  expect(bk.dados.weeks).toEqual([])
  const r = await openRepo('coach-4', indexedDB)
  await importBackup(r, bk)
  expect((await r.all('series')).map(s => s.id)).toEqual(['v1s'])
})

test('o CSV distingue dois atletas com o mesmo nome', async () => {
  const { seriesToCsv } = await import('../src/storage/csv')
  const csv = seriesToCsv([serie('x1', 'j1'), serie('x2', 'j2')], [{ id: 'j1', nome: 'João' }, { id: 'j2', nome: 'João' }], [])
  const nomes = csv.split('\r\n').slice(1, 3).map(l => l.split(';')[0])
  expect(nomes[0]).not.toBe(nomes[1])
})
