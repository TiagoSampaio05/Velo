import type { TrackSample } from './manager'

/**
 * Perspetiva na vista de frente. Quando a barra se aproxima da câmara os discos crescem e as posições (em px, medidas ao eixo ótico)
 * crescem com eles: com a escala da calibração (disco parado) a velocidade sai maior (+7% no pico de um puxão sintético com a
 * barra a aproximar-se ±15 cm a 4 m). Modelo de câmara estenopeica nivelada com o eixo ótico a meio do frame: a altura real é
 * `Y = Yc + (yc − y) · 0,45 / h(t)`, logo `z = s · ((yc − y) / k(t) − (yc − y0))` com `k(t) = h(t) / h0` e `s` os metros por px da calibração.
 *
 * `k(t)` vem da altura dos discos só nos frames nítidos (sem arrasto, `hl`/`hr` dos amostras), média dos dois discos, suavizada no
 * tempo (reta ajustada aos frames nítidos a ±`SMOOTH` frames) e interpolada nos frames com arrasto, onde a altura nunca se usa. Sem frames
 * nítidos, k = 1 (a escala da calibração, como antes). Limitado a [0,85; 1,18]: mais do que isso não é aproximação, é erro.
 */
export const SMOOTH = 8
const K_MIN = 0.85, K_MAX = 1.18

/** k(t) em cada amostra (1 = sem aproximação). */
export function scaleFactors(samples: TrackSample[]): number[] {
  const cal = samples[0]?.cal
  if (!cal) return samples.map(() => 1)
  const idx: number[] = [], raw: number[] = []
  samples.forEach((p, i) => {
    const ks: number[] = []
    if (p.hl) ks.push(p.hl / cal.hl0)
    if (p.hr) ks.push(p.hr / cal.hr0)
    if (ks.length) { idx.push(i); raw.push(ks.reduce((a, b) => a + b, 0) / ks.length) }
  })
  if (!idx.length) return samples.map(() => 1)
  // janela de ±SMOOTH frames (de todos, não só dos nítidos): um puxão rápido deixa uma lacuna sem frames nítidos e a janela não pode
  // atravessá-la a misturar valores de antes e depois
  // (ajuste de uma reta na janela, avaliada no centro: uma média simples enviesava as pontas, onde a janela é de um lado só)
  const sm = raw.map((_, j) => {
    const w = idx.map((v, q) => (Math.abs(v - idx[j]!) <= SMOOTH ? q : -1)).filter(q => q >= 0)
    const n = w.length, mx = w.reduce((a, q) => a + idx[q]!, 0) / n, my = w.reduce((a, q) => a + raw[q]!, 0) / n
    let sxx = 0, sxy = 0
    for (const q of w) { sxx += (idx[q]! - mx) ** 2; sxy += (idx[q]! - mx) * (raw[q]! - my) }
    const k = sxx > 0 ? my + (sxy / sxx) * (idx[j]! - mx) : my
    return Math.min(K_MAX, Math.max(K_MIN, k))
  })
  // interpolação linear entre frames nítidos; fora do primeiro e do último fica o valor deles
  const out: number[] = []
  let j = 0
  for (let i = 0; i < samples.length; i++) {
    while (j + 1 < idx.length && idx[j + 1]! <= i) j++
    if (i <= idx[0]!) out.push(sm[0]!)
    else if (j + 1 >= idx.length) out.push(sm[sm.length - 1]!)
    else {
      const a = idx[j]!, b = idx[j + 1]!, w = (samples[i]!.t - samples[a]!.t) / (samples[b]!.t - samples[a]!.t)
      out.push(sm[j]! + w * (sm[j + 1]! - sm[j]!))
    }
  }
  return out
}

/** Amostras de frente com `y` e `tilt` recalculados com a escala que varia no tempo; o resto igual. Sem `cal` ou sem `px`, devolve-as sem mexer. */
export function perspectiveCorrect(samples: TrackSample[]): TrackSample[] {
  const cal = samples[0]?.cal
  if (!cal) return samples
  const k = scaleFactors(samples)
  return samples.map((p, i) => {
    if (!p.px) return p
    const z = (yPx: number, y0: number, s: number) => s * 1000 * ((cal.yc - yPx) / k[i]! - (cal.yc - y0))
    const zl = z(p.px.ly, cal.y0l, cal.sl), zr = z(p.px.ry, cal.y0r, cal.sr)
    return { ...p, y: -(zl + zr) / 2, tilt: zl - zr }
  })
}
