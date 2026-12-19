import type { GrayFrame } from '../../src/tracking/frame'

/**
 * Gerador de vídeos sintéticos de levantamentos com velocidade conhecida, em TypeScript puro (corre no CI, sem Python,
 * sem OpenCV, sem ficheiros de vídeo). Cada frame é desenhado por cima de um fundo estático; a posição da barra vem de
 * um perfil cosseno, por isso VM, pico e deslocamento de cada subida calculam-se à mão:
 *   posição = D·(1 − cos πu)/2 ,  VM = D/T ,  pico = D·π/(2T) ,  deslocamento = D.
 * Continua a ideia de reference/gen_squat_video.py (640×480, 60 fps, disco de 45 cm = 150 px).
 */

export const FS = 60
export const W = 640
export const H = 480
export const DISC_R = 75
export const MPP = 0.45 / (2 * DISC_R)

export interface Variant {
  name: string
  /** Logótipo (cunhas claras) e furos a rodar com o disco. */
  logo?: boolean
  /** Desfocagem de movimento: obturador aberto o intervalo todo do frame. */
  blur?: boolean
  /** Luz a piscar: faixas de brilho que andam e variação global. */
  flicker?: boolean
  /** Mão/braço a tapar ~1/4 do disco durante alguns frames de cada subida. */
  occlude?: boolean
  /** Compressão forte: blocos 8×8 DCT com a tabela JPEG de luminância ×5 (qualidade ~10). */
  compress?: boolean
  /** Inclinação da câmara em graus. */
  tilt?: number
  /** Outro disco parado perto do que se move. */
  otherDisc?: boolean
  /** Dois discos da mesma barra, iguais (mesma cor): o de trás (razão `ratio` do raio) desloca-se (dx, dy) px do da frente, que o tapa onde se sobrepõem. */
  twin?: { dx: number; dy: number; ratio: number }
  /** Com `twin`: o disco de trás só aparece a partir deste instante (s); antes disso vê-se só um disco. */
  twinFrom?: number
  /** De frente: fps reais da câmara (120 em câmara lenta) e fator de câmara lenta (4: lido a 30 fps). Por defeito 60 e 1. */
  fps?: number
  slow?: number
  /** De frente: altura do disco em px (por defeito 150; os olímpicos precisam de mais quadro, do chão até acima da cabeça). */
  discPx?: number
  /** De frente: fração do intervalo do frame em que o obturador está aberto; a barra anda nesse intervalo e o disco aparece esticado na vertical (arrasto). */
  smear?: number
  /** De frente: a aproximação à câmara muda também as posições (perspetiva em torno do meio do quadro), não só o tamanho dos discos. */
  persp?: boolean
  /** Vista de frente: dois discos de perfil (retângulos altos e estreitos) nas pontas da barra, com o corpo do atleta entre eles. */
  view?: 'frente'
  /** De frente: inclinação da barra, diferença de altura esquerda − direita que oscila ±`frontTiltCm` (cm), com média nula. */
  frontTiltCm?: number
  /** De frente: aproximação e afastamento da câmara, fração de amplitude da escala (0,02 = ±2%), 1 no frame 0. */
  approach?: number
  /** De frente: o disco da esquerda fica tapado durante alguns frames de cada subida. */
  hideLeft?: boolean
  /** Com `twin`: o disco da frente fica tapado (menos a parte da direita, onde está o de trás) durante alguns frames de cada subida. */
  coverFront?: boolean
  /** Tirar a barra dos suportes no início: movimento horizontal de 15 cm com uma subida de 5 cm. */
  unrack?: boolean
  /** Passos de saída (só agachamento): três passos para trás, com a barra a subir e descer ~4 cm. */
  steps?: boolean
  /** Pousar a barra no fim: desce 3 cm e anda 20 cm para o suporte, sobe 5 cm e fica. */
  rackEnd?: boolean
  /** Tirar e pousar com subidas de 15 cm em vez de 5 cm: passam o deslocamento mínimo, só as regras as apanham. */
  big?: boolean
  /** Supino com pausa de 1,5 s parado no peito entre a descida e a subida. */
  pauseS?: number
  /** Repetição falhada no fim: desce e só sobe 60% da amplitude, voltando a descer. */
  failed?: boolean
}

export type ExerciseName = 'agach' | 'meioAgach' | 'supino' | 'arranque' | 'metida' | 'arremesso'
export const OLY_NAMES: ExerciseName[] = ['arranque', 'metida', 'arremesso']

/** `move` desloca a barra (dx, dy em m) com perfil cosseno; `down` e `up` são as descidas e subidas das repetições (as únicas que contam). */
export interface Segment { kind: 'still' | 'down' | 'up' | 'move'; dur: number; dx?: number; dy?: number }
export interface Expected { vm: number; peak: number; disp: number; dur: number }

export interface Motion {
  segments: Segment[]
  depth: number
  /** Posição vertical da barra (m, para cima) e horizontal (m, para a direita) no instante t. */
  posAt(t: number): number
  xAt(t: number): number
  duration: number
  expected: Expected[]
  /** Centro do disco no frame 0 (px). */
  start: { x: number; y: number }
  /** Olímpicos: altura máxima da barra desde o início (m) e quanto desce da altura máxima à receção (m). */
  oly?: { maxHeight: number; catchDrop: number }
}

/** Olímpico (uma só subida, o puxão): sobe 1,10 m em 0,785 s com perfil cosseno (pico 2,2 m/s, VM 1,40), pára no topo, desce 20 cm em 0,3 s (a receção) e fica parado. */
export function olyMotion(): Motion {
  const D = 1.1, T = 0.785, drop = 0.2
  const segments: Segment[] = [{ kind: 'still', dur: 0.5 }, { kind: 'up', dur: T }, { kind: 'down', dur: 0.3 }, { kind: 'still', dur: 1.2 }]
  const at = (tt: number) => {
    if (tt < 0.5) return 0
    if (tt < 0.5 + T) return D * (1 - Math.cos(Math.PI * (tt - 0.5) / T)) / 2
    if (tt < 0.5 + T + 0.3) return D - drop * (1 - Math.cos(Math.PI * (tt - 0.5 - T) / 0.3)) / 2
    return D - drop
  }
  return { segments, depth: D, posAt: at, xAt: () => 0, duration: 0.5 + T + 0.3 + 1.2, expected: [{ vm: D / T, peak: D * Math.PI / (2 * T), disp: D, dur: T }], start: { x: 250, y: 425 }, oly: { maxHeight: D, catchDrop: drop } }
}

/** Agachamento: 2 subidas de 50 cm em 0,95 s e 1,15 s. Meio agachamento: 2 subidas de 35 cm em 0,8 s e 0,95 s. Supino: 2 subidas de 40 cm em 0,8 s e 1,0 s, com pausa no peito. */
export function motionFor(ex: ExerciseName, v: Pick<Variant, 'unrack' | 'steps' | 'rackEnd' | 'big' | 'pauseS' | 'failed'> = {}): Motion {
  if (OLY_NAMES.includes(ex)) return olyMotion()
  const squat = ex !== 'supino'
  const depth = ex === 'agach' ? 0.5 : ex === 'meioAgach' ? 0.35 : 0.4
  const ups = ex === 'agach' ? [0.95, 1.15] : ex === 'meioAgach' ? [0.8, 0.95] : [0.8, 1.0]
  const downDur = ex === 'agach' ? 0.85 : ex === 'meioAgach' ? 0.75 : 1.1
  const pause = v.pauseS ?? (squat ? 0.12 : 0.3)
  const segments: Segment[] = [{ kind: 'still', dur: 0.5 }]
  if (v.unrack) segments.push({ kind: 'move', dur: 0.6, dx: v.big ? 0.25 : 0.15, dy: v.big ? 0.15 : 0.05 }, { kind: 'still', dur: 0.4 })
  if (v.steps && squat) {
    for (let i = 0; i < 3; i++) segments.push({ kind: 'move', dur: 0.5, dx: -0.08, dy: 0.04 }, { kind: 'move', dur: 0.5, dy: -0.04 })
    segments.push({ kind: 'still', dur: 0.6 })
  }
  for (const u of ups) segments.push({ kind: 'down', dur: downDur }, { kind: 'still', dur: pause }, { kind: 'up', dur: u }, { kind: 'still', dur: 0.4 })
  if (v.failed) segments.push({ kind: 'down', dur: downDur }, { kind: 'still', dur: pause }, { kind: 'move', dur: 1.3, dy: 0.6 * depth }, { kind: 'still', dur: 0.3 }, { kind: 'move', dur: 0.9, dy: -0.6 * depth }, { kind: 'still', dur: 0.5 })
  if (v.rackEnd) segments.push({ kind: 'move', dur: 0.8, dx: v.big ? -0.3 : -0.2, dy: -0.03 }, { kind: 'move', dur: 0.5, dx: -0.04, dy: v.big ? 0.15 : 0.05 }, { kind: 'still', dur: 0.5 })
  const bounds: Array<{ t0: number; t1: number; y0: number; x0: number; seg: Segment }> = []
  let t = 0, y = 0, x = 0
  for (const s of segments) {
    bounds.push({ t0: t, t1: t + s.dur, y0: y, x0: x, seg: s })
    t += s.dur
    if (s.kind === 'down') y -= depth
    if (s.kind === 'up') y += depth
    if (s.kind === 'move') { y += s.dy ?? 0; x += s.dx ?? 0 }
  }
  const at = (tt: number) => {
    const b = bounds.find(q => tt < q.t1) ?? bounds[bounds.length - 1]!
    const u = Math.min(1, Math.max(0, (tt - b.t0) / (b.t1 - b.t0)))
    const e = (1 - Math.cos(Math.PI * u)) / 2
    const k = b.seg.kind
    return { y: k === 'down' ? b.y0 - depth * e : k === 'up' ? b.y0 + depth * e : k === 'move' ? b.y0 + (b.seg.dy ?? 0) * e : b.y0, x: k === 'move' ? b.x0 + (b.seg.dx ?? 0) * e : b.x0 }
  }
  return {
    segments, depth, posAt: tt => at(tt).y, xAt: tt => at(tt).x, duration: t,
    expected: ups.map(T => ({ vm: depth / T, peak: depth * Math.PI / (2 * T), disp: depth, dur: T })),
    start: { x: 250, y: squat ? 150 : 170 },
  }
}

/** Intervalos de tempo (s) das subidas, para a oclusão e para os testes. */
export function ascentWindows(m: Motion): Array<[number, number]> {
  const out: Array<[number, number]> = []
  let t = 0
  for (const s of m.segments) { if (s.kind === 'up') out.push([t, t + s.dur]); t += s.dur }
  return out
}

// ---- utilitários ----
const hash = (a: number, b: number) => {
  let h = (a * 374761393 + b * 668265263) | 0
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const rng = (seed: number) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)

/** Tons de cinzento (0–255) do disco: corpo, anel do rebordo, miolo (ponta da barra) e ponto central. */
const BODY = 95, RIM = 60, HUB = 200, DOT = 20, LOGO = 215, HOLE = 20, SKIN = 135, BAR = 160

/** Cinzento e opacidade do disco no ponto (dx, dy) relativo ao centro, com o disco rodado de `ang`. */
function shadeDisc(dx: number, dy: number, ang: number, logo: boolean, R = DISC_R, outline = false): [number, number] {
  const d = Math.hypot(dx, dy)
  const a = clamp01(R + 0.5 - d)
  if (a <= 0) return [0, 0]
  let g = BODY
  const rr = Math.abs(d - 0.73 * R)
  g += (RIM - g) * clamp01(1.5 - rr) // anel de ~2 px
  if (outline) g += (RIM - g) * clamp01(2 - (R - d)) // contorno escuro de ~2 px no rebordo: é o que separa o disco da frente do de trás
  if (logo && d > 0.25 * R && d < 0.85 * R) {
    let phi = Math.atan2(dy, dx) - ang
    phi = ((phi % (2 * Math.PI / 3)) + 2 * Math.PI / 3) % (2 * Math.PI / 3)
    if (Math.abs(phi - Math.PI / 3) < 0.4) g = LOGO
  }
  if (logo) {
    for (let k = 0; k < 5; k++) {
      const th = ang + (k * 2 * Math.PI) / 5
      const hd = Math.hypot(dx - 0.55 * R * Math.cos(th), dy - 0.55 * R * Math.sin(th))
      g += (HOLE - g) * clamp01(0.09 * R + 0.5 - hd)
    }
  }
  g += (HUB - g) * clamp01(10.5 - d)
  g += (DOT - g) * clamp01(4.5 - d)
  return [g, a]
}

// DCT 8×8 e tabela JPEG de luminância ×5
const DCT = Array.from({ length: 8 }, (_, k) => Array.from({ length: 8 }, (_, n) => (k === 0 ? Math.SQRT1_2 : 1) * 0.5 * Math.cos(((2 * n + 1) * k * Math.PI) / 16)))
const QTAB = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99]

function compress(f: Float32Array, w: number, h: number, scale = 5) {
  const blk = new Float64Array(64), tmp = new Float64Array(64), co = new Float64Array(64)
  for (let by = 0; by + 8 <= h; by += 8)
    for (let bx = 0; bx + 8 <= w; bx += 8) {
      for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) blk[j * 8 + i] = f[(by + j) * w + bx + i]! - 128
      for (let j = 0; j < 8; j++) for (let k = 0; k < 8; k++) { let s = 0; for (let i = 0; i < 8; i++) s += DCT[k]![i]! * blk[j * 8 + i]!; tmp[j * 8 + k] = s }
      for (let k = 0; k < 8; k++) for (let l = 0; l < 8; l++) { let s = 0; for (let j = 0; j < 8; j++) s += DCT[l]![j]! * tmp[j * 8 + k]!; co[l * 8 + k] = s }
      for (let q = 0; q < 64; q++) { const st = QTAB[q]! * scale; co[q] = Math.round(co[q]! / st) * st }
      for (let j = 0; j < 8; j++) for (let k = 0; k < 8; k++) { let s = 0; for (let l = 0; l < 8; l++) s += DCT[l]![j]! * co[l * 8 + k]!; tmp[j * 8 + k] = s }
      for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { let s = 0; for (let k = 0; k < 8; k++) s += DCT[k]![i]! * tmp[j * 8 + k]!; f[(by + j) * w + bx + i] = s + 128 }
    }
}

export interface Clip {
  w: number; h: number; n: number; fps: number
  /** Fator de câmara lenta (1 = normal): `times` são tempos do ficheiro, o tempo real é times / slow. */
  slow: number
  times: number[]
  motion: Motion
  /** Disco que se move: centro (px) e raio no frame 0; o "toque" do utilizador. */
  disc0: { x: number; y: number; r: number }
  /** Centro do outro disco parado, se houver. */
  other: { x: number; y: number } | null
  /** Os dois discos da barra (variantes `twin`): vetor da frente para trás em px e razão dos raios. */
  twin: { dx: number; dy: number; ratio: number } | null
  /** De frente: centros e tamanho (px) dos dois discos no frame 0. */
  front: { l: { x: number; y: number; w: number; h: number }; r: { x: number; y: number; w: number; h: number } } | null
  /** De frente: diferença de altura esquerda − direita (m) no instante t. */
  tiltAt(t: number): number
  frame(i: number): GrayFrame
  /** Fração do disco tapada (px) no frame i, 0 se não houver oclusão. */
  occludedFraction(i: number): number
}

export function makeClip(ex: ExerciseName, v: Variant, seed = 1): Clip {
  const motion = motionFor(ex, v)
  const FSv = v.view === 'frente' ? v.fps ?? FS : FS, slowF = v.view === 'frente' ? v.slow ?? 1 : 1
  const n = Math.round(motion.duration * FSv)
  const th = ((v.tilt ?? 0) * Math.PI) / 180, cs = Math.cos(th), sn = Math.sin(th)
  const mx = W / 2, my = H / 2
  // imagem → cena (rotação inversa); cena → imagem
  const toScene = (px: number, py: number): [number, number] => [mx + (px - mx) * cs + (py - my) * sn, my - (px - mx) * sn + (py - my) * cs]
  const toImage = (sx: number, sy: number): [number, number] => [mx + (sx - mx) * cs - (sy - my) * sn, my + (sx - mx) * sn + (sy - my) * cs]
  const other = v.otherDisc ? { x: motion.start.x + 2 * DISC_R + 12, y: 330 } : null

  // fundo estático: manchas suaves + ruído fixo (+ outro disco)
  const bg = new Float32Array(W * H)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const [sx, sy] = toScene(x, y)
      const cx = Math.floor(sx / 40), cy = Math.floor(sy / 40), fx = sx / 40 - cx, fy = sy / 40 - cy
      const a = hash(cx, cy), b = hash(cx + 1, cy), c = hash(cx, cy + 1), d = hash(cx + 1, cy + 1)
      const smooth = a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
      let g = 48 + 14 * smooth + 8 * (hash(x, y) - 0.5)
      if (other) {
        const [gd, al] = shadeDisc(sx - other.x, sy - other.y, 0.4, false)
        g += (gd - g) * al
      }
      bg[y * W + x] = g
    }

  const occWindows = v.occlude || v.coverFront ? ascentWindows(motion).map(([a]) => [Math.round((a + 0.3) * FS), Math.round((a + 0.3) * FS) + 9] as [number, number]) : []
  const occluded = (i: number) => occWindows.some(([a, b]) => i >= a && i < b)
  const OCC_X = 0.4 * DISC_R, OCC_Y = 0.9 * DISC_R
  const K = v.blur ? 9 : 1
  const out = new Float32Array(W * H)

  const frame = (i: number): GrayFrame => {
    out.set(bg)
    const t = i / FS
    const bbox = DISC_R + 10 + (v.blur ? 14 : 0)
    // posição da barra (cena) em K instantes do intervalo de exposição [t − 1/FS, t]
    const sub: Array<{ cx: number; cy: number; ang: number }> = []
    for (let k = 0; k < K; k++) {
      const tk = K === 1 ? t : t - (k / (K - 1)) / FS
      sub.push({ cx: motion.start.x + motion.xAt(Math.max(0, tk)) / MPP, cy: motion.start.y - motion.posAt(Math.max(0, tk)) / MPP, ang: v.logo ? 2 * Math.PI * 1.5 * tk : 0 })
    }
    const occ = occluded(i)
    const [icx, icy] = toImage(sub[0]!.cx, sub[0]!.cy)
    const tw = v.twin ?? null
    const x0 = Math.max(0, Math.floor(Math.min(icx, icx + (tw?.dx ?? 0)) - bbox)), x1 = Math.min(W, Math.ceil(Math.max(icx, icx + (tw?.dx ?? 0)) + bbox))
    const y0 = Math.max(0, Math.floor(Math.min(icy, icy + (tw?.dy ?? 0)) - bbox - 6)), y1 = Math.min(H, Math.ceil(Math.max(icy, icy + (tw?.dy ?? 0)) + bbox + 6))
    // faixa da barra (toda a largura) e área do disco
    for (let y = y0; y < y1; y++) {
      for (let x = 0; x < W; x++) {
        const inDisc = x >= x0 && x < x1
        const [sx, sy] = toScene(x, y)
        let acc = 0
        for (const s of sub) {
          let g = bg[y * W + x]!
          // barra: faixa horizontal de 12 px
          g += (BAR - g) * clamp01(6.5 - Math.abs(sy - s.cy))
          if (inDisc) {
            if (tw && t >= (v.twinFrom ?? 0)) { // o disco de trás é desenhado primeiro: o da frente tapa-o onde se sobrepõem
              const [gb, ab] = shadeDisc(sx - s.cx - tw.dx, sy - s.cy - tw.dy, s.ang, !!v.logo, tw.ratio * DISC_R, true)
              g += (gb - g) * ab
            }
            const [gd, al] = shadeDisc(sx - s.cx, sy - s.cy, s.ang, !!v.logo, DISC_R, !!tw)
            g += (gd - g) * al
          }
          if (occ && v.coverFront) {
            // tapa o disco da frente à esquerda de cx + 0,25R (e em |dy| < 1,05R); o de trás fica à direita
            const ox = clamp01(s.cx + 0.25 * DISC_R - sx + 0.5), oy = clamp01(1.05 * DISC_R + 0.5 - Math.abs(sy - s.cy))
            g += (SKIN - g) * ox * oy
          } else if (occ) {
            // mão/braço rigidamente ligado à barra: tapa o disco à esquerda de cx − 0,4R, só em |dy| < 0,9R
            const ox = clamp01(s.cx - OCC_X - sx + 0.5), oy = clamp01(OCC_Y + 0.5 - Math.abs(sy - s.cy))
            g += (SKIN - g) * ox * oy
          }
          acc += g
        }
        out[y * W + x] = acc / K
      }
    }
    // luz a piscar
    if (v.flicker) {
      const glob = 1 + 0.08 * Math.sin(2 * Math.PI * i * 0.4)
      for (let y = 0; y < H; y++) {
        const gain = glob * (1 + 0.3 * Math.sin(2 * Math.PI * (y / 70 + 0.29 * i)))
        for (let x = 0; x < W; x++) out[y * W + x]! *= gain
      }
    }
    // ruído do sensor
    const r = rng(seed * 100003 + i)
    for (let p = 0; p < W * H; p++) out[p]! += (r() + r() - 1) * 3.5
    const res = Float32Array.from(out)
    if (v.compress) compress(res, W, H)
    for (let p = 0; p < res.length; p++) res[p] = Math.min(255, Math.max(0, Math.round(res[p]!)))
    return { g: res, w: W, h: H }
  }

  // ---- vista de frente
  const DRf = (v.discPx ?? 2 * DISC_R) / 2, mppF = 0.45 / (2 * DRf)
  const FX = { l: 150, r: 490 }, HW = 9 * (DRf / DISC_R)
  const tiltAt = (t: number) => (v.frontTiltCm ? ((v.frontTiltCm / 100) * Math.sin(2 * Math.PI * 0.5 * t)) : 0)
  const scaleAt = (t: number) => 1 + (v.approach ?? 0) * Math.sin(2 * Math.PI * 0.4 * t)
  // `t` = instante da cena (s, tempo real); `i` = índice do frame (para o disco tapado)
  const drawFront = (t: number, i: number) => {
    out.set(bg)
    const k = scaleAt(t)
    // perspetiva: a aproximação à câmara estica as posições em torno do meio do quadro
    const P = (y: number) => (v.persp ? H / 2 + k * (y - H / 2) : y)
    const cy = P(motion.start.y - motion.posAt(t) / mppF)
    const yl = P(motion.start.y - motion.posAt(t) / mppF - (tiltAt(t) / mppF) / 2), yr = P(motion.start.y - motion.posAt(t) / mppF + (tiltAt(t) / mppF) / 2) // esquerda mais alta quando tilt > 0 (y cresce para baixo)
    const hh = DRf * k, hw = HW * k
    // corpo do atleta entre os discos (parado), por trás da barra
    for (let y = 110; y < H; y++) for (let x = 260; x < 380; x++) out[y * W + x] = 112 + 8 * (hash(x >> 2, y >> 2) - 0.5)
    for (let y = Math.max(0, Math.round(cy - 6)); y < Math.min(H, Math.round(cy + 7)); y++) for (let x = FX.l; x <= FX.r; x++) out[y * W + x] = BAR // barra
    const disc = (cx: number, cyd: number) => {
      for (let y = Math.max(0, Math.floor(cyd - hh - 2)); y < Math.min(H, Math.ceil(cyd + hh + 3)); y++)
        for (let x = Math.max(0, Math.floor(cx - hw - 2)); x < Math.min(W, Math.ceil(cx + hw + 3)); x++) {
          const dx = x - cx, dy = y - cyd
          const a = clamp01(hw + 0.5 - Math.abs(dx)) * clamp01(hh + 0.5 - Math.abs(dy))
          if (a <= 0) continue
          const rim = Math.max(clamp01(2 - (hh - Math.abs(dy))), clamp01(2 - (hw - Math.abs(dx)))) // contorno escuro de ~2 px
          const g = BODY + (RIM - BODY) * rim + (Math.abs(dx) < 0.3 * hw ? 45 : 0) // faixa clara ao meio (relevo do disco)
          out[y * W + x] = out[y * W + x]! + (g - out[y * W + x]!) * a
        }
    }
    disc(FX.l, yl); disc(FX.r, yr)
    if (v.hideLeft && frontHidden(i)) for (let y = Math.max(0, Math.round(yl - hh - 4)); y < Math.min(H, Math.round(yl + hh + 5)); y++) for (let x = FX.l - 30; x <= FX.l + 30; x++) out[y * W + x] = SKIN
  }
  const acc = new Float32Array(W * H)
  const frontFrame = (i: number): GrayFrame => {
    const t = i / FSv
    if (!v.smear) drawFront(t, i)
    else {
      // arrasto: média de 7 instantes do tempo em que o obturador esteve aberto (a barra sobe nesse intervalo: o disco aparece esticado na vertical)
      const K = 7
      acc.fill(0)
      for (let q = 0; q < K; q++) { drawFront(Math.max(0, t - (q / (K - 1)) * v.smear / FSv), i); for (let p = 0; p < W * H; p++) acc[p]! += out[p]! }
      for (let p = 0; p < W * H; p++) out[p] = acc[p]! / K
    }
    const r = rng(seed * 100003 + i)
    for (let p = 0; p < W * H; p++) out[p]! += (r() + r() - 1) * 3.5
    const res = Float32Array.from(out)
    if (v.compress) compress(res, W, H)
    for (let p = 0; p < res.length; p++) res[p] = Math.min(255, Math.max(0, Math.round(res[p]!)))
    return { g: res, w: W, h: H }
  }
  const frontHidden = (i: number) => ascentWindows(motion).some(([a]) => i >= Math.round((a + 0.3) * FSv) && i < Math.round((a + 0.3) * FSv) + 9)
  const front = v.view === 'frente' ? { l: { x: FX.l, y: motion.start.y - tiltAt(0) / mppF / 2, w: 2 * HW, h: 2 * DRf }, r: { x: FX.r, y: motion.start.y + tiltAt(0) / mppF / 2, w: 2 * HW, h: 2 * DRf } } : null

  const [d0x, d0y] = toImage(motion.start.x, motion.start.y)
  return {
    w: W, h: H, n, fps: FSv / slowF, slow: slowF, times: Array.from({ length: n }, (_, i) => (i / FSv) * slowF), motion,
    disc0: { x: d0x, y: d0y, r: DISC_R }, other, twin: v.twin ?? null, front, tiltAt, frame: v.view === 'frente' ? frontFrame : frame,
    occludedFraction: i => {
      if (!occluded(i)) return 0
      let inside = 0, cover = 0
      for (let y = -DISC_R; y <= DISC_R; y++) for (let x = -DISC_R; x <= DISC_R; x++) {
        if (x * x + y * y > DISC_R * DISC_R) continue
        inside++
        if (x < -OCC_X && Math.abs(y) < OCC_Y) cover++
      }
      return cover / inside
    },
  }
}

export const VARIANTS: Variant[] = [
  { name: 'base' },
  { name: 'logótipo e furos a rodar', logo: true },
  { name: 'desfocagem de movimento', blur: true },
  { name: 'luz a piscar', flicker: true },
  { name: 'mão a tapar 1/4 do disco', occlude: true },
  { name: 'compressão forte', compress: true },
  { name: 'câmara inclinada 2,5°', tilt: 2.5 },
  { name: 'outro disco parado perto', otherDisc: true },
  // dois discos da mesma barra, iguais; o de trás 3–10% mais pequeno e o da frente tapa-o
  { name: 'dois discos: sobreposição parcial (trás 7% menor)', twin: { dx: 60, dy: 40, ratio: 0.93 } },
  { name: 'dois discos: sem sobreposição (trás 10% menor)', twin: { dx: 120, dy: 20, ratio: 0.9 } },
  { name: 'dois discos: o de trás quase todo escondido (3% menor)', twin: { dx: 14, dy: 10, ratio: 0.97 } },
  { name: 'dois discos: o de trás só aparece a meio da série', twin: { dx: 110, dy: 25, ratio: 0.93 }, twinFrom: 1.2 },
  { name: 'dois discos: frente tapada durante alguns frames', twin: { dx: 110, dy: 25, ratio: 0.93 }, coverFront: true },
  { name: 'supino com pausa de 1,5 s no peito', pauseS: 1.5 },
  { name: 'repetição falhada (60% da amplitude)', failed: true },
  { name: 'tirar e pousar a barra', unrack: true, rackEnd: true },
  { name: 'tirar e pousar com subidas de 15 cm', unrack: true, rackEnd: true, big: true },
  { name: 'passos de saída e pousar (agachamento)', unrack: true, steps: true, rackEnd: true },
]

/** Variantes de frente (vista de frente, dois discos de perfil): só para agachamento, meio agachamento e supino. */
export const FRONT_VARIANTS: Variant[] = [
  { name: 'de frente: base', view: 'frente' },
  { name: 'de frente: inclinação de ±3 cm', view: 'frente', frontTiltCm: 3 },
  { name: 'de frente: aproximação e afastamento (±2%)', view: 'frente', approach: 0.02 },
  { name: 'de frente: disco da esquerda tapado alguns frames', view: 'frente', hideLeft: true },
  { name: 'de frente: compressão forte', view: 'frente', compress: true },
]

/** Vista de frente nos olímpicos (experimental): câmara lenta de 120 fps lida a 30 (fator 4), disco de 90 px (0,45 m), subida de 1,10 m com pico de 2,2 m/s e receção 20 cm abaixo. */
const OLY_FRONT = { view: 'frente' as const, fps: 120, slow: 4, discPx: 90 }
export const FRONT_OLY_VARIANTS: Variant[] = [
  { name: 'olímpico de frente: base (120 fps, fator 4)', ...OLY_FRONT },
  { name: 'olímpico de frente: arrasto, aproximação ±15 cm a 4 m (tamanho dos discos) e inclinação de 2 cm', ...OLY_FRONT, smear: 1, approach: 0.0375, frontTiltCm: 2 },
  { name: 'olímpico de frente: disco da esquerda tapado alguns frames', ...OLY_FRONT, smear: 1, hideLeft: true },
  // perspetiva a sério: a aproximação de ±15 cm a 4 m muda também a escala das posições, não só o tamanho dos discos
  { name: 'olímpico de frente: aproximação ±15 cm a 4 m com perspetiva (as posições também mudam de escala)', ...OLY_FRONT, smear: 1, approach: 0.0375, persp: true, frontTiltCm: 2 },
]
