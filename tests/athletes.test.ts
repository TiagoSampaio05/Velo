import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { addAthlete, checkName, deleteAthlete, renameAthlete, summarize } from '../src/storage/athletes'
import { openRepo } from '../src/storage/repo'
import type { Series } from '../src/storage/model'

const s = (id: string, atletaId: string): Series => ({
  id, atletaId, sessaoId: 'x', exercicio: 'agach', cargaKg: 100, vista: 'lado', fpsFicheiro: 60, fatorCamaraLenta: 1, metrosPorPixel: 0.003,
  versaoAlgoritmo: 1, trajetoria: { t: [], x: [], y: [], confianca: [] }, reps: [],
})

test('resumo: análises por atleta, por ordem alfabética (com acentos)', () => {
  const r = summarize([{ id: '2', nome: 'Óscar' }, { id: '1', nome: 'Ana' }, { id: '3', nome: 'Zé' }], [s('a', '1'), s('b', '1'), s('c', '2')])
  expect(r).toEqual([{ id: '1', nome: 'Ana', analises: 2, rotulo: 'Ana' }, { id: '2', nome: 'Óscar', analises: 1, rotulo: 'Óscar' }, { id: '3', nome: 'Zé', analises: 0, rotulo: 'Zé' }])
})

test('nome: limpa espaços e recusa vazio, comprido e repetido (sem distinguir maiúsculas nem acentos)', () => {
  expect(checkName('  Ana   Silva ', [])).toBe('Ana Silva')
  expect(() => checkName('   ', [])).toThrow(/Escreve o nome/)
  expect(() => checkName('x'.repeat(61), [])).toThrow(/60/)
  expect(() => checkName('JOSE', ['José'])).toThrow(/Já existe/)
})

test('renomear e apagar: o atleta apagado leva as suas análises e só essas', async () => {
  const repo = await openRepo('ath', indexedDB)
  await addAthlete(repo, '1', 'Ana')
  await addAthlete(repo, '2', 'Rui')
  await expect(addAthlete(repo, '3', 'ana')).rejects.toThrow(/Já existe/)
  await repo.put('series', s('a', '1')); await repo.put('series', s('b', '1')); await repo.put('series', s('c', '2'))
  expect((await renameAthlete(repo, '1', 'Ana Maria')).nome).toBe('Ana Maria')
  await expect(renameAthlete(repo, '1', 'Rui')).rejects.toThrow(/Já existe/)
  await expect(renameAthlete(repo, '9', 'X')).rejects.toThrow(/já não existe/)
  expect(await deleteAthlete(repo, '1')).toBe(2)
  expect((await repo.all('series')).map(x => x.id)).toEqual(['c'])
  expect((await repo.all('athletes')).map(x => x.nome)).toEqual(['Rui'])
  repo.close()
})
