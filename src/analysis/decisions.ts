import type { Series } from '../storage/model'
import { isCounted, type LiftResult, type Rep } from './lift'
import { maxTilt } from './tilt'

/** Decisão do utilizador sobre uma subida: incluída ou excluída. A subida identifica-se pelo instante do seu pico (s, tempo real desde o início da trajetória): os índices das fronteiras mudam com o filtro. */
export interface Decision { t: number; contada: boolean; rotulo?: string; motivo?: string }

/** As decisões do utilizador que há nestas subidas (as das regras não contam: essas voltam a aplicar-se). `fs` só depende das amostras, não do algoritmo. */
export const decisionsOf = (ascents: Rep[], fs: number): Decision[] =>
  ascents.filter(a => a.manual).map(a => ({ t: a.pk / fs, contada: isCounted(a), rotulo: a.rotulo, motivo: a.motivo }))

/** As mesmas, de uma análise guardada. */
export const savedDecisions = (s: Pick<Series, 'reps' | 'naoContadas'>, fs: number): Decision[] => decisionsOf([...s.reps, ...(s.naoContadas ?? [])], fs)

/** Todas as subidas de uma análise, com a inclinação (`tiltCm`, só de frente) e as decisões do utilizador por cima das regras. */
export function decidedAscents(r: LiftResult, tiltCm: number[] | null, decisions: Decision[]): Rep[] {
  const out: Rep[] = r.ascents.map(a => ({ ...a, ...(tiltCm ? { incl: maxTilt(tiltCm, a) } : {}) }))
  for (const d of decisions) {
    const a = out.find(x => d.t >= r.t[x.s]! && d.t <= r.t[x.e]!)
    if (a) Object.assign(a, { contada: d.contada, manual: true, rotulo: d.rotulo, motivo: d.motivo })
  }
  return out
}
