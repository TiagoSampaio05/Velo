/** Número em formato português (vírgula decimal, espaço nos milhares). */
export const fmt = (n: number, d = 2) =>
  Number.isFinite(n) ? n.toLocaleString('pt-PT', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—'

/** mm:ss.cc a partir de segundos. */
export function fmtTime(s: number): string {
  const t = Math.max(0, s)
  const m = Math.floor(t / 60)
  return `${String(m).padStart(2, '0')}:${(t - m * 60).toFixed(2).padStart(5, '0')}`
}

/** Segundos curtos para frases: "2,3 s". */
export const fmtSec = (s: number) => `${fmt(s, 1)} s`
