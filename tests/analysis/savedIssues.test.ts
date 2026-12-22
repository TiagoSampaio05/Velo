import { expect, test } from 'vitest'
import type { Rep } from '../../src/analysis/lift'
import { savedIssues } from '../../src/analysis/plausibility'
import type { Series } from '../../src/storage/model'

const rep = { disp: 0.5, pv: 1, mpv: 0.6, mv: 0.5 } as Rep
const base = { exercicio: 'agach', trajetoria: { t: [], x: [], y: [], confianca: [] } } as unknown as Series

test('com o estado dos frames e o achatamento guardados, os avisos refazem-se', () => {
  const s = { ...base, trajetoria: { ...base.trajetoria, estado: ['good', 'doubtful', 'recovered', 'good'] }, achatamento: 0.2, difDiscos: 0.15 } as Series
  const i = savedIssues(s, [rep])
  expect(i).toHaveLength(3)
  expect(i[0]).toContain('50% dos frames')
  expect(i[1]).toContain('Disco achatado 20%')
  expect(i[2]).toContain('alturas diferentes (15%)')
  // já resolvidos na análise nova: um aviso guardado não ressuscita
  expect(savedIssues({ ...s, trajetoria: { ...s.trajetoria, estado: ['good'] }, achatamento: null, difDiscos: undefined, verificar: i }, [rep])).toEqual([])
})

test('numa análise antiga ficam os avisos que não se conseguem recalcular; os das repetições seguem as repetições', () => {
  const kept = ['30% dos frames com confiança baixa no seguimento', 'Disco achatado 16%: filma mais de lado, a escala pode estar errada']
  const s = { ...base, verificar: ['Deslocamento de 134 cm, acima do normal (100 cm)', 'Pico de 3,1 m/s, acima do normal (2,5 m/s)', ...kept] } as Series
  expect(savedIssues(s, [rep])).toEqual(kept)
  expect(savedIssues(s, [{ ...rep, disp: 1.34 }])).toEqual(['Deslocamento de 134 cm, acima do normal (100 cm)', ...kept])
})
