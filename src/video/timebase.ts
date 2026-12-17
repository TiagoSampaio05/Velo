/** fps do ficheiro a partir dos instantes de apresentação dos frames (mediaTime). Usa o 1.º quartil dos intervalos, que ignora pausas. */
export function fpsFromTimestamps(ts: number[]): number {
  const d: number[] = []
  for (let i = 1; i < ts.length; i++) if (ts[i]! > ts[i - 1]!) d.push(ts[i]! - ts[i - 1]!)
  if (!d.length) return 30
  d.sort((a, b) => a - b)
  return Math.max(1, Math.round(1 / d[Math.floor(d.length * 0.25)]!))
}

/** Tempo real = tempo do ficheiro / fator de câmara lenta. */
export const realTime = (fileTime: number, slow: number) => fileTime / slow

/**
 * Instante real (s) do frame apresentado depois de um seek. `mediaTime` vem do requestVideoFrameCallback;
 * se faltar, ou se estiver absurdamente longe do pedido (frame errado), usa o instante pedido.
 */
export function resolveFrameTime(mediaTime: number | null, requested: number): number {
  return mediaTime !== null && Number.isFinite(mediaTime) && Math.abs(mediaTime - requested) <= 0.25 ? mediaTime : requested
}
