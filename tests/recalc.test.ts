import 'fake-indexeddb/auto'
import { afterEach, expect, test } from 'vitest'
import { decidedAscents } from '../src/analysis/decisions'
import { LIFTS } from '../src/analysis/exercises'
import { analyseLift, isCounted } from '../src/analysis/lift'
import { ALGORITHM_VERSION } from '../src/analysis/version'
import type { DropRecord, Series } from '../src/storage/model'
import { countStale, recalcAll, recalcSeries, samplesOf } from '../src/storage/recalc'
import { openRepo } from '../src/storage/repo'

const FC = LIFTS.agach.fc
afterEach(() => { LIFTS.agach.fc = FC })

/** Tirar da barra (15 cm, sem descida antes) e três agachamentos de 50 cm, a 60 fps, em mm; ruído fixo de ±1 mm. */
const y: number[] = []
const move = (d: number, s: number) => { const y0 = y[y.length - 1] ?? 0; for (let i = 1; i <= s * 60; i++) y.push(y0 + (d * (1 - Math.cos((Math.PI * i) / (s * 60)))) / 2) }
move(0, 0.5); move(150, 0.6); move(0, 0.8)
for (let k = 0; k < 3; k++) { move(-500, 1); move(500, 0.8 + 0.1 * k); move(0, 0.5) }
const trajetoria = { t: y.map((_, i) => i / 60), x: y.map(() => 0), y: y.map((v, i) => -v + Math.sin(i * 2.4)), confianca: y.map(() => 1) }

/** Uma análise guardada por uma versão anterior: outro filtro (bem mais baixo, para as fronteiras das subidas mudarem de índice de certeza), e as decisões do utilizador nas subidas dadas. */
function oldSeries(id: string, decide: Record<number, boolean>): Series {
  LIFTS.agach.fc = FC * 0.4
  const r = analyseLift(samplesOf(trajetoria), 0.001, 1, 'agach', 100)
  LIFTS.agach.fc = FC
  if ('err' in r) throw new Error(r.err)
  const asc = decidedAscents(r, null, []).map((a, i) => (i in decide ? { ...a, contada: decide[i]!, manual: true, rotulo: 'excluída', motivo: 'Excluída por ti' } : a))
  return { id, atletaId: 'a', sessaoId: '2026-12-10', exercicio: 'agach', cargaKg: 100, vista: 'lado', fpsFicheiro: 60, fatorCamaraLenta: 1, metrosPorPixel: 0.001, versaoAlgoritmo: 1, trajetoria, reps: asc.filter(isCounted), naoContadas: asc.filter(a => !isCounted(a)), alteradaEm: '2026-12-11T10:00:00.000Z' }
}

test('recalcular: valores novos, e o que o utilizador incluiu ou excluiu fica, mesmo com outros índices', () => {
  const s = oldSeries('s', { 0: true, 2: false }) // incluiu o tirar da barra e excluiu a 2.ª repetição
  const n = recalcSeries(s)!
  expect(n.versaoAlgoritmo).toBe(ALGORITHM_VERSION)
  expect(n.reps).toHaveLength(3)
  expect(n.naoContadas).toHaveLength(1)
  const starts = (x: Series) => [...x.reps, ...x.naoContadas!].map(r => r.s)
  expect(starts(n), 'o filtro novo muda as fronteiras: pelo índice as decisões perdiam-se').not.toEqual(starts(s))
  expect(n.naoContadas![0]!.pk / 60).toBeCloseTo(s.naoContadas![0]!.pk / 60, 1)
  expect(n.naoContadas![0]).toMatchObject({ contada: false, manual: true, motivo: 'Excluída por ti' })
  expect(n.reps[0]).toMatchObject({ contada: true, manual: true })
  expect(n.reps[1]!.mv).toBeGreaterThan(s.reps[1]!.mv) // o viés da VM diminui
  // sem decisões, as regras voltam a aplicar-se: só o tirar da barra fica de fora
  expect(recalcSeries(oldSeries('r', {}))!.naoContadas!.map(a => [a.rotulo, a.manual])).toEqual([['tirar da barra', undefined]])
})

test('recalcular todas: só as antigas, sem mudar a data de alteração; as que não dão resultado e as sem vídeo ficam como estavam', async () => {
  const repo = await openRepo('recalc', indexedDB)
  const empty = { t: [0], x: [0], y: [0], confianca: [1] }
  const drop = { id: 'd', sessaoId: 'x', data: '2026-12-10T10:00:00Z', distanciaRefM: 1, fatorCamaraLenta: 1, fpsFicheiro: 60, metrosPorPixel: 0.001, gMs2: 1, erroPct: 1, fatorSugerido: 1, vImpactoMs: 1, alturaQuedaM: 1, versaoAlgoritmo: 1,
    trajetoria: { t: [...Array(90)].map((_, i) => i / 60), x: Array(90).fill(0), y: [...Array(90)].map((_, i) => 4905 * Math.min(Math.max(i / 60 - 0.5, 0), 0.5) ** 2), confianca: Array(90).fill(1) } } as DropRecord
  const cur = { ...oldSeries('atual', {}), versaoAlgoritmo: ALGORITHM_VERSION }, broken = { ...oldSeries('curta', {}), trajetoria: empty }
  const noVideo = { ...cur, id: 'nv', semVideo: true, versaoAlgoritmo: 0, reps: [], trajetoria: { t: [], x: [], y: [], confianca: [] } }
  await repo.putAll({ series: [oldSeries('velha', { 2: false }), cur, broken, noVideo], drops: [drop] })
  expect(await countStale(repo)).toBe(3)
  expect(await recalcAll(repo)).toEqual({ feitas: 2, falhadas: 1, comOutrasReps: 0 })
  expect(await repo.get('series', 'velha')).toMatchObject({ versaoAlgoritmo: ALGORITHM_VERSION, alteradaEm: '2026-12-11T10:00:00.000Z', reps: [{}, {}] })
  for (const s of [cur, broken, noVideo]) expect(await repo.get('series', s.id)).toEqual(s)
  expect((await repo.get('drops', 'd'))!.gMs2).toBeCloseTo(9.81, 0)
  expect(await countStale(repo)).toBe(1)
})
