import { decidedAscents, savedDecisions } from '../analysis/decisions'
import { analyseDrop } from '../analysis/dropTest'
import { analyseLift, isCounted } from '../analysis/lift'
import { savedIssues } from '../analysis/plausibility'
import { tiltSeries } from '../analysis/tilt'
import { ALGORITHM_VERSION } from '../analysis/version'
import type { TrackSample } from '../tracking/manager'
import type { DropRecord, RawTrajectory, Series } from './model'
import type { openRepo } from './repo'

/** As amostras do seguimento, como estavam quando se guardou a análise. */
export const samplesOf = ({ t, x, y, confianca, estado, inclinacao }: RawTrajectory): TrackSample[] =>
  t.map((tt, i) => ({ t: tt, x: x[i]!, y: y[i]!, conf: confianca[i] ?? 1, state: estado?.[i] ?? 'good', ...(inclinacao ? { tilt: inclinacao[i] ?? 0 } : {}) }))

/** Feita com uma versão anterior do cálculo. Um resultado sem vídeo não tem nada para recalcular. */
export const isStale = (s: Pick<Series, 'versaoAlgoritmo' | 'semVideo'>) => !s.semVideo && s.versaoAlgoritmo < ALGORITHM_VERSION

/** A análise com o algoritmo atual, a partir da trajetória guardada; as inclusões e exclusões do utilizador mantêm-se. null se já não der repetições. */
export function recalcSeries(s: Series): Series | null {
  const samples = samplesOf(s.trajetoria)
  const r = analyseLift(samples, s.metrosPorPixel, s.fatorCamaraLenta, s.exercicio, s.cargaKg)
  if ('err' in r) return null
  const ascents = decidedAscents(r, s.vista === 'frente' ? tiltSeries(samples, r.t, s.fatorCamaraLenta) : null, savedDecisions(s, r.fs))
  const reps = ascents.filter(isCounted)
  if (!reps.length && s.reps.length) return null
  return { ...s, versaoAlgoritmo: ALGORITHM_VERSION, reps, naoContadas: ascents.filter(a => !isCounted(a)), verificar: savedIssues(s, reps) }
}

export function recalcDrop(d: DropRecord): DropRecord | null {
  const r = analyseDrop(samplesOf(d.trajetoria), d.metrosPorPixel, d.fatorCamaraLenta)
  if ('err' in r) return null
  return { ...d, versaoAlgoritmo: ALGORITHM_VERSION, gMs2: r.drop.g, erroPct: r.drop.errPct, fatorSugerido: r.drop.suggest, vImpactoMs: r.drop.vImpact, alturaQuedaM: r.drop.fall }
}

type Repo = Awaited<ReturnType<typeof openRepo>>
const stale = async (repo: Repo) => ({ series: (await repo.all('series')).filter(isStale), drops: (await repo.all('drops')).filter(isStale) })

/** Quantas análises e testes de queda estão por recalcular. */
export const countStale = async (repo: Repo): Promise<number> => { const o = await stale(repo); return o.series.length + o.drops.length }

/**
 * Recalcula as análises antigas, numa só transação. As que não dão resultado ficam como estavam. Não muda a data de alteração: não foi o
 * utilizador que as alterou, e uma alteração feita noutro telemóvel tem de continuar a ganhar (ver `fate` em `backup.ts`).
 */
export async function recalcAll(repo: Repo): Promise<{ feitas: number; falhadas: number; comOutrasReps: number }> {
  const old = await stale(repo)
  const series = old.series.flatMap(s => recalcSeries(s) ?? []), drops = old.drops.flatMap(d => recalcDrop(d) ?? [])
  await repo.putAll({ series, drops })
  const n = new Map(old.series.map(s => [s.id, s.reps.length])), feitas = series.length + drops.length
  return { feitas, falhadas: old.series.length + old.drops.length - feitas, comOutrasReps: series.filter(s => s.reps.length !== n.get(s.id)).length }
}
