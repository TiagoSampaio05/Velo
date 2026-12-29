import { LIFTS } from '../analysis/exercises'
import { bestVelocity } from '../analysis/history'
import { localDay } from '../storage/dates'
import type { DropRecord, Series } from '../storage/model'
import { fmt } from './format'
import { samplesOf } from '../storage/recalc'
import { navigate } from './app'
import { flow, resetFlow } from './state'

/** "18 dez, 16:20" (ou só "18 dez" se só há o dia: as análises antigas não guardaram a hora). `when` = ISO com hora, ou AAAA-MM-DD. */
export function fmtWhen(when: string): string {
  const d = new Date(when.length === 10 ? `${when}T12:00:00` : when)
  if (Number.isNaN(d.getTime())) return when
  const day = `${d.getDate()} ${d.toLocaleString('pt-PT', { month: 'short' }).replace('.', '')}`
  return when.length === 10 ? day : `${day}, ${d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}`
}

/** "dez 2026" a partir de AAAA-MM ou de uma data AAAA-MM-DD: um resultado sem vídeo só tem o mês. */
export const fmtMonth = (d: string): string => { const [y, m] = d.split('-').map(Number) as [number, number]; return new Date(y, m - 1, 1).toLocaleString('pt-PT', { month: 'short', year: 'numeric' }).replace('.', '') }

/** Chave de ordenação (mais recente = maior): o dia da filmagem (nas antigas, o da análise) e, no mesmo dia, a hora da análise. */
export const sortKey = (s: Pick<Series, 'dataFilmagem' | 'guardadaEm'>, day: string): string => `${s.dataFilmagem ?? (s.guardadaEm ? localDay(new Date(s.guardadaEm)) : day)} ${s.guardadaEm ?? ''}`
export const dropSortKey = (d: DropRecord): string => sortKey({ dataFilmagem: d.dataFilmagem, guardadaEm: d.data }, '')

/** Data como se mostra: a da filmagem; com a hora da análise só se foi no próprio dia (a hora da filmagem não se guarda). */
export function whenOf(s: Pick<Series, 'dataFilmagem' | 'guardadaEm' | 'semVideo'>, day: string): string {
  if (s.semVideo) return fmtMonth(day)
  return fmtWhen(s.dataFilmagem && !(s.guardadaEm && localDay(new Date(s.guardadaEm)) === s.dataFilmagem) ? s.dataFilmagem : s.guardadaEm ?? day)
}
export const dropWhen = (d: DropRecord): string => whenOf({ dataFilmagem: d.dataFilmagem, guardadaEm: d.data }, '')

/** Nome de uma linha de análise para o leitor de ecrã (e para o "Apagar" dela): "Agachamento, 100,0 kg, VMP 0,52 m/s, 22 dez, 15:40". */
export const rowName = (s: Series, day: string): string => {
  const v = bestVelocity(s)
  return `${LIFTS[s.exercicio].nome}, ${fmt(s.cargaKg, 1)} kg, ${s.semVideo ? 'sem vídeo' : Number.isFinite(v) ? `${LIFTS[s.exercicio].kind === 'oly' ? 'pico' : 'VMP'} ${fmt(v)} m/s` : 'sem repetições'}${s.falhada ? ', falhada' : ''}, ${whenOf(s, day)}`
}

/** Aviso (HTML) dos registos guardados que esta versão não sabe mostrar, ou vazio: não rebentam o ecrã, mas também não desaparecem em silêncio. */
export const strangeNote = (n: number): string => n ? `<p class="field-error note view-warn" role="status">${n === 1 ? '1 registo guardado não aparece' : `${n} registos guardados não aparecem`}: esta versão da Velo não ${n === 1 ? 'o' : 'os'} reconhece. Não ${n === 1 ? 'foi apagado' : 'foram apagados'}.</p>` : ''

/** Abre uma análise guardada nos Resultados (recalcula-se das amostras guardadas; Incluir/Excluir e "Atualizar" funcionam). */
export function openSaved(s: Series, athleteName: string, day: string): void {
  resetFlow()
  Object.assign(flow, {
    saved: s, athleteId: s.atletaId, athleteName, exercise: s.exercicio, massKg: s.cargaKg, slow: s.fatorCamaraLenta, fileFps: s.fpsFicheiro,
    mPerPx: s.metrosPorPixel, view: s.vista, analysedAt: s.guardadaEm ?? day, filmDate: s.dataFilmagem ?? day,
    samples: samplesOf(s.trajetoria), // as decisões do utilizador vêm de `saved` (results.ts)
  })
  void navigate('results')
}
