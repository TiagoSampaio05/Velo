import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { GrayFrame } from '../../src/tracking/manager'
import { CONFIRM_DTS } from '../../src/tracking/pair'

/** Vídeos de teste reais (`test-videos/`, git-ignored) e descodificação via Python/OpenCV: o Node não lê HEVC. */
export const videoPath = (name: string) => join(__dirname, '../../test-videos', name)
const SCRIPT = join(__dirname, '../../scripts/decode_frames.py')

export const hasOpenCv = (): boolean => {
  try { execFileSync('python3', ['-c', 'import cv2'], { stdio: 'ignore' }); return true } catch { return false }
}
/** true se o vídeo existe e há descodificador: os testes reais saltam quando é false (por exemplo no CI). */
export const canDecode = (name: string) => existsSync(videoPath(name)) && hasOpenCv()

export interface Decoded { w: number; h: number; times: number[]; frame: (i: number) => GrayFrame; dispose: () => void }

/** Frames em cinzento entre t0 e t1 (s), com o lado maior a 720 px como na app. */
export function decode(name: string, t0: number, t1: number): Decoded {
  const dir = mkdtempSync(join(tmpdir(), 'velo-frames-'))
  execFileSync('python3', ['-I', SCRIPT, videoPath(name), dir, String(t0), String(t1)], { stdio: 'inherit' })
  const { w, h, times } = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8')) as { w: number; h: number; times: number[] }
  const raw = readFileSync(join(dir, 'frames.bin')), chroma = readFileSync(join(dir, 'chroma.bin'))
  return {
    w, h, times,
    frame: i => ({
      g: Float32Array.from(raw.subarray(i * w * h, (i + 1) * w * h)), w, h,
      c: [0, 1].map(k => Float32Array.from(chroma.subarray((2 * i + k) * w * h, (2 * i + k + 1) * w * h), x => x - 128)) as [Float32Array, Float32Array],
    }),
    dispose: () => rmSync(dir, { recursive: true, force: true }),
  }
}

/** Os frames dos instantes `dts` (s) depois do primeiro: o que a calibração olha para confirmar o par de discos. */
export function framesAfter(v: Decoded, dts = CONFIRM_DTS): GrayFrame[] {
  return dts.map(dt => v.times.findIndex(t => t >= v.times[0]! + dt)).filter(i => i > 0).map(i => v.frame(i))
}

/**
 * Cópia comprimida do vídeo (720p, H.264 a ~2 Mb/s pelo codificador do sistema: é o que acontece quando passa por uma app de
 * mensagens), criada uma vez em `test-videos/` (git-ignored). Devolve o nome, ou '' se não há vídeo, OpenCV ou codificador.
 */
export function compressedCopy(name: string): string {
  const copy = `comprimido-${name.replace(/\.[^.]+$/, '')}.mp4`
  if (!canDecode(name)) return ''
  if (!existsSync(videoPath(copy))) {
    try { execFileSync('python3', ['-I', join(__dirname, '../../scripts/compress_copy.py'), videoPath(name), videoPath(copy)], { stdio: 'ignore' }) } catch { return '' }
  }
  return existsSync(videoPath(copy)) ? copy : ''
}
