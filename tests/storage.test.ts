import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { seriesToCsv } from '../src/storage/csv'
import { openRepo } from '../src/storage/repo'
import type { Series } from '../src/storage/model'
import type { Rep } from '../src/analysis/lift'

const rep: Rep = { s: 0, e: 10, pk: 5, pe: 8, mv: 0.5, mpv: 0.6, pv: 0.8, tpv: 0.3, dur: 1, disp: 0.5, fm: 1200.4, fp: 1500, pm: 700, pp: 900 }
const serie: Series = {
  id: 's1', atletaId: 'a1', sessaoId: 'x1', exercicio: 'agach', cargaKg: 100, vista: 'lado', fpsFicheiro: 60, fatorCamaraLenta: 1,
  metrosPorPixel: 0.003, versaoAlgoritmo: 1, trajetoria: { t: [0], x: [0], y: [0], confianca: [1] }, reps: [rep, rep],
}

test('CSV: cabeçalho, BOM, vírgula decimal, aspas e uma linha por repetição', () => {
  const csv = seriesToCsv([serie], [{ id: 'a1', nome: 'Silva; "Zé"' }], [{ id: 'x1', data: '2026-12-17' }])
  const lines = csv.replace('﻿', '').trim().split('\r\n')
  expect(csv.startsWith('﻿')).toBe(true)
  expect(lines).toHaveLength(3)
  expect(lines[1]).toBe('"Silva; ""Zé""";2026-12-17;agach;100,0;1;0,500;0,600;0,800;0,500;1200;1500;700;900;1')
})

test('repositório: guarda, lê, lista e apaga', async () => {
  const repo = await openRepo('t', indexedDB)
  await repo.put('athletes', { id: 'a1', nome: 'Ana' })
  await repo.put('series', serie)
  expect((await repo.get('athletes', 'a1'))?.nome).toBe('Ana')
  expect((await repo.all('series'))[0]!.reps).toHaveLength(2)
  await repo.remove('series', 's1')
  expect(await repo.get('series', 's1')).toBeUndefined()
  repo.close()
})
