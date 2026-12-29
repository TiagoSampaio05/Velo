import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { chromium } from '@playwright/test'
import { encodeJpeg } from '../synthetic/jpeg'
import { FS, makeClip, type ExerciseName, type Variant } from '../synthetic/render'

/** O ffmpeg que o Playwright instala com o Chromium (só lê MJPEG e escreve VP9/WebM, o que chega e não obriga a instalar nada no CI). */
export function playwrightFfmpeg(): string {
  let d = dirname(chromium.executablePath())
  while (d !== dirname(d) && !/ms-playwright$/.test(d)) d = dirname(d)
  const dir = readdirSync(d).find(n => n.startsWith('ffmpeg-'))
  if (!dir) throw new Error(`ffmpeg do Playwright não encontrado em ${d}: corre "npx playwright install chromium"`)
  const exe = readdirSync(join(d, dir)).find(n => n.startsWith('ffmpeg'))!
  return join(d, dir, exe)
}

/** Escreve um vídeo WebM (VP9, todos os frames chave para os seeks serem exatos) do clip sintético. Devolve o caminho. */
export function writeVideo(outDir: string, ex: ExerciseName, v: Variant, pad: { leadS: number; tailS: number; uhd?: boolean; vertical?: boolean } = { leadS: 0, tailS: 0 }): { path: string; expected: ReturnType<typeof makeClip>['motion']['expected'] } {
  mkdirSync(outDir, { recursive: true })
  const path = join(outDir, `${ex}-${v.name.replace(/\W+/g, '_')}${pad.leadS || pad.tailS ? `-pad${pad.leadS}-${pad.tailS}` : ''}${pad.uhd ? '-4k' : ''}${pad.vertical ? '-vertical' : ''}.webm`)
  const clip = makeClip(ex, v)
  if (!existsSync(path)) {
    const jpgs: Buffer[] = []
    // parado antes e depois da série: repete os frames do início e do fim (o ruído do sensor muda de frame para frame)
    const seq: number[] = []
    for (let k = 0; k < Math.round(pad.leadS * FS); k++) seq.push(k % 30)
    for (let i = 0; i < clip.n; i++) seq.push(i)
    for (let k = 0; k < Math.round(pad.tailS * FS); k++) seq.push(clip.n - 24 + (k % 24))
    for (const i of seq) jpgs.push(Buffer.from(encodeJpeg(clip.frame(i))))
    execFileSync(playwrightFfmpeg(), ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FS), '-i', 'pipe:0',
      ...(pad.uhd ? ['-vf', 'scale=2880:2160,pad=3840:2160:480:0'] : pad.vertical ? ['-vf', 'transpose=1,scale=1080:1440,pad=1080:1920:0:240'] : []), '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p', '-b:v', '0', '-crf', '15', '-g', '1', '-deadline', 'realtime', '-cpu-used', '8', path],
    { input: Buffer.concat(jpgs), maxBuffer: 1 << 28 })
  }
  return { path, expected: clip.motion.expected }
}

/** 2 s de imagem preta a 60 fps (640×480): um frame preto é um frame. */
export function writeBlackVideo(outDir: string): string {
  mkdirSync(outDir, { recursive: true })
  const path = join(outDir, 'preto.webm')
  if (!existsSync(path)) {
    const jpg = Buffer.from(encodeJpeg({ g: new Float32Array(640 * 480), w: 640, h: 480 }))
    execFileSync(playwrightFfmpeg(), ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '60', '-i', 'pipe:0', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p', '-g', '1', '-deadline', 'realtime', '-cpu-used', '8', path], { input: Buffer.concat(Array<Buffer>(120).fill(jpg)) })
  }
  return path
}
