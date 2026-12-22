/** Processamento de sinal: reamostragem, filtro Butterworth ida e volta e derivada. */

/** Reamostra (T, Y) para frequência constante fs, por interpolação linear. T crescente, em segundos. */
export function resample(T: number[], Y: number[], fs: number): number[] {
  const n = Math.floor((T[T.length - 1]! - T[0]!) * fs) + 1
  const out = new Array<number>(n)
  let j = 0
  for (let i = 0; i < n; i++) {
    const t = T[0]! + i / fs
    while (j < T.length - 2 && T[j + 1]! < t) j++
    const dt = T[j + 1]! - T[j]!
    const f = dt > 0 ? (t - T[j]!) / dt : 0
    out[i] = Y[j]! + (Y[j + 1]! - Y[j]!) * Math.max(0, Math.min(1, f))
  }
  return out
}

/** Butterworth passa-baixo de 2.ª ordem, uma só passagem (introduz atraso). */
export function lowpass(x: number[], fc: number, fs: number): number[] {
  const K = Math.tan((Math.PI * fc) / fs)
  const q = Math.SQRT2
  const nrm = 1 / (1 + q * K + K * K)
  const b0 = K * K * nrm
  const b1 = 2 * b0
  const a1 = 2 * (K * K - 1) * nrm
  const a2 = (1 - q * K + K * K) * nrm
  const y = new Array<number>(x.length)
  let x1 = x[0]!, x2 = x[0]!, y1 = x[0]!, y2 = x[0]!
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i]! + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2
    x2 = x1; x1 = x[i]!; y2 = y1; y1 = v; y[i] = v
  }
  return y
}

/** Duas passagens de um Butterworth de 2.ª ordem baixam o corte (−3 dB) para esta fração do desenhado: (√2 − 1)^(1/4). */
const TWO_PASS = 0.802

/**
 * Passa-baixo ida e volta (fase zero), com extremos refletidos para reduzir o efeito de borda. `fc` é o corte real (−3 dB) das duas
 * passagens: cada uma desenha-se com fc ÷ 0,802. A divisão faz-se na frequência já corrigida da transformação bilinear (a tangente), para o
 * corte ficar certo também a 30 fps, onde dividir os Hz diretamente o punha até ~15% acima.
 */
export function filtfilt(x: number[], fc: number, fs: number): number[] {
  const n = x.length
  if (n < 4) return x.slice()
  const p = Math.min(n - 1, Math.round((3 * fs) / fc))
  const e: number[] = []
  for (let i = p; i > 0; i--) e.push(2 * x[0]! - x[i]!)
  for (let i = 0; i < n; i++) e.push(x[i]!)
  for (let i = n - 2; i >= n - 1 - p; i--) e.push(2 * x[n - 1]! - x[i]!)
  const fd = (Math.atan(Math.tan((Math.PI * fc) / fs) / TWO_PASS) * fs) / Math.PI
  let y = lowpass(e, fd, fs).reverse()
  y = lowpass(y, fd, fs).reverse()
  return y.slice(p, p + n)
}

/** Derivada por diferenças centrais (diferenças laterais nos extremos). */
export function deriv(y: number[], fs: number): number[] {
  const n = y.length
  const d = new Array<number>(n)
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1)
    const b = Math.min(n - 1, i + 1)
    d[i] = b > a ? ((y[b]! - y[a]!) * fs) / (b - a) : 0
  }
  return d
}
