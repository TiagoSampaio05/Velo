/** fps do ficheiro a partir dos instantes de apresentação dos frames (mediaTime). Usa o 1.º quartil dos intervalos, que ignora pausas. null sem nenhum intervalo: não se assume nada. */
export function fpsFromTimestamps(ts: number[]): number | null {
  const d: number[] = []
  for (let i = 1; i < ts.length; i++) if (ts[i]! > ts[i - 1]!) d.push(ts[i]! - ts[i - 1]!)
  if (!d.length) return null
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

/**
 * fps a que a câmara gravou, por defeito: 0 = não foi câmara lenta. Não se tenta adivinhar pelos metadados do .mov:
 * `com.apple.quicktime.full-frame-rate-playback-intent = 0` também aparece em vídeos normais de 60 fps do iPhone (docs/PLANO.md).
 */
export const DEFAULT_REC_FPS = 0

/** Fator de câmara lenta = fps de gravação / fps do ficheiro (arredondado, mínimo 1); 0 fps de gravação = velocidade normal (e 0 fps do ficheiro = por medir). */
export const slowFactor = (recFps: number, fileFps: number) => (recFps > 0 && fileFps > 0 ? Math.max(1, Math.round(recFps / fileFps)) : 1)

/** A partir deste lado maior (px) o vídeo conta como 4K: a análise demora mais e não ganha precisão. */
export const UHD_SIDE = 2560
export const isUhd = (w: number, h: number) => Math.max(w, h) >= UHD_SIDE
