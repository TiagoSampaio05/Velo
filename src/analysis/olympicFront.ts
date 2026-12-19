import type { Rep } from './lift'
import type { Trajectory } from './trajectory'

/**
 * Olímpicos de frente (EXPERIMENTAL, só validados com sintéticos): de frente não há trajetória da barra nem desvio horizontal, só o
 * movimento vertical e a inclinação. O puxão é a subida mais rápida (a outra, se houver, é levantar-se depois da receção).
 *
 * - pico e tempo até ao pico: os do puxão;
 * - altura máxima: da barra, desde o início do puxão (de frente não se sabe a altura do chão);
 * - altura da receção: o ponto mais baixo da barra depois da altura máxima (antes de uma subida seguinte, se houver), também desde o início;
 * - descida para baixo da barra: altura máxima − altura da receção;
 * - inclinação (esquerda − direita, em módulo, cm): a máxima no puxão e a máxima da altura máxima até 0,2 s depois da receção.
 */
export interface OlyFrontMetrics {
  /** O puxão (índices na trajetória). */
  pull: Rep
  peak: number
  tPeak: number
  maxHeight: number
  catchHeight: number
  catchDrop: number
  tiltPull: number
  tiltCatch: number
}

/** `ascents` = as subidas contadas; `tiltCm` na mesma escala de tempo de `tr`. null se não há subida. */
export function olympicFrontMetrics(tr: Trajectory, ascents: Rep[], tiltCm: number[]): OlyFrontMetrics | null {
  if (!ascents.length) return null
  const pull = ascents.reduce((a, b) => (b.pv > a.pv ? b : a))
  const next = ascents.filter(a => a.s > pull.e).sort((a, b) => a.s - b.s)[0]
  const end = next ? next.s : tr.y.length - 1
  let iMax = pull.s
  for (let i = pull.s; i <= end; i++) if (tr.y[i]! > tr.y[iMax]!) iMax = i
  let iCatch = iMax
  for (let i = iMax; i <= end; i++) if (tr.y[i]! < tr.y[iCatch]!) iCatch = i
  const y0 = tr.y[pull.s]!
  const peakTilt = (a: number, b: number) => { let m = 0; for (let i = a; i <= Math.min(b, tiltCm.length - 1); i++) m = Math.max(m, Math.abs(tiltCm[i] ?? 0)); return m }
  return {
    pull, peak: pull.pv, tPeak: pull.tpv, maxHeight: tr.y[iMax]! - y0, catchHeight: tr.y[iCatch]! - y0, catchDrop: tr.y[iMax]! - tr.y[iCatch]!,
    tiltPull: peakTilt(pull.s, pull.e), tiltCatch: peakTilt(iMax, Math.min(end, iCatch + Math.round(0.2 * tr.fs))),
  }
}
