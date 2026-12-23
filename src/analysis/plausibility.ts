import type { LiftKey } from './exercises'
import type { Rep } from './lift'
import type { Series } from '../storage/model'
import { FLAT_WARN } from '../tracking/ellipse'

/** Limites do que é normal por exercício: acima disto é quase de certeza uma escala ou um seguimento errados. Palpites, a afinar com vídeos reais. */
export const LIMITS: Record<LiftKey, { dispM: number; peakMs: number }> = {
  agach: { dispM: 1.0, peakMs: 2.5 },
  meioAgach: { dispM: 0.55, peakMs: 2.5 },
  supino: { dispM: 0.8, peakMs: 2.0 },
  arranque: { dispM: 1.8, peakMs: 3.5 },
  metida: { dispM: 1.6, peakMs: 3.0 },
  arremesso: { dispM: 0.9, peakMs: 3.0 },
}
/** Fração de frames de confiança baixa a partir da qual a análise fica "a verificar". */
export const LOW_CONF_MAX = 0.25

/** Motivos pelos quais uma análise deve ser verificada (lista vazia = nada a assinalar). Só olha para as repetições contadas. */
export function plausibilityIssues(key: LiftKey, reps: Rep[], lowConfFrac: number, flat: number | null, frontDiff: number | null = null): string[] {
  const L = LIMITS[key], out: string[] = []
  const bigD = reps.filter(r => r.disp > L.dispM)
  if (bigD.length) out.push(`Deslocamento de ${Math.round(Math.max(...bigD.map(r => r.disp)) * 100)} cm, acima do normal (${Math.round(L.dispM * 100)} cm)`)
  const fast = reps.filter(r => r.pv > L.peakMs)
  if (fast.length) out.push(`Pico de ${Math.max(...fast.map(r => r.pv)).toFixed(1).replace('.', ',')} m/s, acima do normal (${L.peakMs.toFixed(1).replace('.', ',')} m/s)`)
  if (lowConfFrac > LOW_CONF_MAX) out.push(`${Math.round(lowConfFrac * 100)}% dos frames com confiança baixa no seguimento`)
  if (flat !== null && flat > FLAT_WARN) out.push(`Disco achatado ${Math.round(flat * 100)}%: filma mais de lado, a escala pode estar errada`)
  if (frontDiff !== null && frontDiff > 0.1) out.push(`Os dois discos têm alturas diferentes (${Math.round(frontDiff * 100)}%): o atleta não está de frente para a câmara, a escala pode estar errada`)
  return out
}

/**
 * Os mesmos motivos para uma análise guardada, a partir do que ficou com ela. As análises antigas não têm o estado dos frames nem o
 * achatamento: os avisos que dependem disso não se conseguem recalcular, por isso ficam os que já tinham (só os das repetições se refazem).
 */
export function savedIssues(s: Pick<Series, 'exercicio' | 'trajetoria' | 'achatamento' | 'difDiscos' | 'verificar'>, reps: Rep[]): string[] {
  const st = s.trajetoria.estado
  if (!st) return [...plausibilityIssues(s.exercicio, reps, 0, null), ...(s.verificar ?? []).filter(i => !/^(Deslocamento|Pico) de /.test(i))]
  return plausibilityIssues(s.exercicio, reps, st.length ? st.filter(x => x !== 'good').length / st.length : 0, s.achatamento ?? null, s.difDiscos ?? null)
}
