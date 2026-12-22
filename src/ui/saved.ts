import type { Series } from '../storage/model'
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

/** Chave de ordenação (mais recente = maior): a hora guardada, ou o dia. */
export const sortKey = (s: Series, day: string): string => s.guardadaEm ?? `${day}T00:00:00`

/** Aviso (HTML) dos registos guardados que esta versão não sabe mostrar, ou vazio: não rebentam o ecrã, mas também não desaparecem em silêncio. */
export const strangeNote = (n: number): string => n ? `<p class="field-error note view-warn" role="status">${n === 1 ? '1 registo guardado não aparece' : `${n} registos guardados não aparecem`}: esta versão da Velo não ${n === 1 ? 'o' : 'os'} reconhece. Não ${n === 1 ? 'foi apagado' : 'foram apagados'}.</p>` : ''

/** Abre uma análise guardada nos Resultados (recalcula-se das amostras guardadas; Incluir/Excluir e "Atualizar" funcionam). */
export function openSaved(s: Series, athleteName: string, day: string): void {
  resetFlow()
  const inc = s.trajetoria.inclinacao
  Object.assign(flow, {
    saved: s, athleteId: s.atletaId, athleteName, exercise: s.exercicio, massKg: s.cargaKg, slow: s.fatorCamaraLenta, fileFps: s.fpsFicheiro,
    mPerPx: s.metrosPorPixel, view: s.vista, analysedAt: s.guardadaEm ?? day,
    samples: s.trajetoria.t.map((t, i) => ({ t, x: s.trajetoria.x[i]!, y: s.trajetoria.y[i]!, conf: s.trajetoria.confianca[i] ?? 1, state: s.trajetoria.estado?.[i] ?? 'good' as const, ...(inc ? { tilt: inc[i] ?? 0 } : {}) })),
    // o que o utilizador (ou as regras) deixou de fora, e o que ele incluiu à mão, para as subidas ficarem como estavam
    decisions: [...(s.naoContadas ?? []).map(a => ({ s: a.s, contada: false, rotulo: a.rotulo, motivo: a.motivo })), ...s.reps.filter(r => r.manual).map(r => ({ s: r.s, contada: true }))],
  })
  void navigate('results')
}
