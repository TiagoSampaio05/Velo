export interface SprintRow {
  /** Distância acumulada (m) e tempo desde a primeira passagem (s, tempo real). */
  d: number
  t: number
  /** Tempo parcial (s) e velocidade média (m/s) do segmento anterior; ausentes na primeira linha. */
  split?: number
  v?: number
}

/** Parciais de sprint. times: instantes de passagem em cada cone (segundos do ficheiro); slow: fator de câmara lenta. */
export function sprintSplits(times: number[], dists: number[], slow: number): SprintRow[] {
  const n = Math.min(times.length, dists.length)
  const rows: SprintRow[] = []
  for (let i = 0; i < n; i++) {
    const row: SprintRow = { d: dists[i]!, t: (times[i]! - times[0]!) / slow }
    if (i > 0) {
      row.split = row.t - rows[i - 1]!.t
      row.v = row.split > 0 ? (dists[i]! - dists[i - 1]!) / row.split : 0
    }
    rows.push(row)
  }
  return rows
}
