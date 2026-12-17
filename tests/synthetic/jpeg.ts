import type { GrayFrame } from '../../src/tracking/frame'

/**
 * Codificador JPEG baseline em tons de cinzento, mínimo, sem dependências. Existe só porque o ffmpeg que o Playwright
 * traz (o único que há garantidamente no CI) só descodifica MJPEG: os frames sintéticos entram assim no codificador de
 * vídeo. As tabelas de Huffman são próprias e simples (DC: 12 códigos de 4 bits; AC: 255 códigos de 8 bits), válidas
 * mas pouco eficientes; a quantização é fina (passo 2).
 */
const ZIGZAG = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63]
const DCT = Array.from({ length: 8 }, (_, k) => Array.from({ length: 8 }, (_, n) => (k === 0 ? Math.SQRT1_2 : 1) * 0.5 * Math.cos(((2 * n + 1) * k * Math.PI) / 16)))
const Q = 2

class Bits {
  bytes: number[] = []
  private acc = 0
  private n = 0
  put(value: number, len: number) {
    for (let i = len - 1; i >= 0; i--) {
      this.acc = (this.acc << 1) | ((value >> i) & 1)
      if (++this.n === 8) { this.bytes.push(this.acc); if (this.acc === 0xff) this.bytes.push(0); this.acc = 0; this.n = 0 }
    }
  }
  flush() { while (this.n !== 0) this.put(1, 1) }
}

const category = (v: number) => (v === 0 ? 0 : 32 - Math.clz32(Math.abs(v)))
const bitsOf = (v: number, s: number) => (v >= 0 ? v : v + (1 << s) - 1)

/** @param f largura e altura múltiplas de 8, valores 0–255 */
export function encodeJpeg(f: GrayFrame): Uint8Array {
  if (f.w % 8 || f.h % 8) throw new Error('largura e altura têm de ser múltiplas de 8')
  const out: number[] = [0xff, 0xd8]
  const seg = (marker: number, body: number[]) => out.push(0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 255, ...body)
  seg(0xdb, [0, ...new Array<number>(64).fill(Q)])
  seg(0xc0, [8, f.h >> 8, f.h & 255, f.w >> 8, f.w & 255, 1, 1, 0x11, 0])
  // DC: 12 símbolos (0–11) com 4 bits; contagens por comprimento 1..16
  const dcCounts = new Array<number>(16).fill(0); dcCounts[3] = 12
  const acCounts = new Array<number>(16).fill(0); acCounts[7] = 255
  seg(0xc4, [0x00, ...dcCounts, ...Array.from({ length: 12 }, (_, i) => i)])
  seg(0xc4, [0x10, ...acCounts, ...Array.from({ length: 255 }, (_, i) => i)])
  seg(0xda, [1, 1, 0x00, 0, 63, 0])

  const bits = new Bits()
  const blk = new Float64Array(64), tmp = new Float64Array(64), co = new Int32Array(64)
  let prevDc = 0
  for (let by = 0; by < f.h; by += 8)
    for (let bx = 0; bx < f.w; bx += 8) {
      for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) blk[j * 8 + i] = f.g[(by + j) * f.w + bx + i]! - 128
      for (let j = 0; j < 8; j++) for (let k = 0; k < 8; k++) { let s = 0; for (let i = 0; i < 8; i++) s += DCT[k]![i]! * blk[j * 8 + i]!; tmp[j * 8 + k] = s }
      for (let k = 0; k < 8; k++) for (let l = 0; l < 8; l++) { let s = 0; for (let j = 0; j < 8; j++) s += DCT[l]![j]! * tmp[j * 8 + k]!; co[l * 8 + k] = Math.round(s / Q) }
      const dc = co[0]!, d = dc - prevDc
      prevDc = dc
      const s = category(d)
      bits.put(s, 4); if (s) bits.put(bitsOf(d, s), s)
      let run = 0
      for (let z = 1; z < 64; z++) {
        const v = co[ZIGZAG[z]!]!
        if (v === 0) { run++; continue }
        while (run > 15) { bits.put(0xf0, 8); run -= 16 }
        const c = category(v)
        bits.put((run << 4) | c, 8); bits.put(bitsOf(v, c), c)
        run = 0
      }
      if (run > 0) bits.put(0x00, 8)
    }
  bits.flush()
  const body = bits.bytes
  const res = new Uint8Array(out.length + body.length + 2)
  res.set(out); res.set(body, out.length); res.set([0xff, 0xd9], out.length + body.length)
  return res
}
