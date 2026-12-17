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
