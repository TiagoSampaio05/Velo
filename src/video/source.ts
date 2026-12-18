import { toChroma, toGray } from '../tracking/ncc'
import type { GrayFrame } from '../tracking/manager'
import { fpsFromTimestamps, resolveFrameTime } from './timebase'

const MAX_SIDE = 720

/** Um vídeo escolhido pelo utilizador, lido frame a frame (seek) para um canvas de trabalho. */
export class VideoSource {
  readonly video = document.createElement('video')
  /** Último frame desenhado (tamanho de trabalho, no máximo 720 px de lado). */
  readonly canvas = document.createElement('canvas')
  private cx = this.canvas.getContext('2d', { willReadFrequently: true })!
  private url = ''
  w = 0
  h = 0
  /** Dimensões do ficheiro (a análise trabalha numa versão reduzida: w e h). */
  nativeW = 0
  nativeH = 0
  duration = 0
  /** fps do ficheiro (não da gravação). */
  fps = 30

  constructor() {
    const v = this.video
    v.muted = true
    v.playsInline = true
    v.preload = 'auto'
    v.setAttribute('playsinline', '')
    v.setAttribute('muted', '')
  }

  async load(file: File): Promise<void> {
    this.url = URL.createObjectURL(file)
    const v = this.video
    await new Promise<void>((ok, ko) => {
      v.onloadedmetadata = () => ok()
      v.onerror = () => ko(new Error('Este vídeo não abre neste navegador. No iPhone, tenta Definições › Câmara › Formatos › Mais compatível.'))
      v.src = this.url
    })
    if (!v.videoWidth || !Number.isFinite(v.duration)) throw new Error('Não consegui ler as dimensões ou a duração do vídeo.')
    this.nativeW = v.videoWidth
    this.nativeH = v.videoHeight
    const s = Math.min(1, MAX_SIDE / Math.max(v.videoWidth, v.videoHeight))
    this.w = this.canvas.width = Math.round(v.videoWidth * s)
    this.h = this.canvas.height = Math.round(v.videoHeight * s)
    this.duration = v.duration
    this.fps = await this.detectFps()
    await this.seek(0)
  }

  /**
   * Posiciona no frame que contém o instante t (segundos do ficheiro), desenha-o no canvas e devolve o
   * instante real desse frame (mediaTime do requestVideoFrameCallback). Em vídeos de fps variável, como
   * os do iPhone, o frame nem sempre está em t: o instante nominal k/fps daria velocidades erradas.
   */
  async seek(t: number): Promise<number> {
    const v = this.video
    // um quarto de frame para dentro do intervalo evita cair no frame anterior por arredondamento
    const target = Math.max(0, Math.min(this.duration, t + 0.25 / this.fps))
    let frameTime: number | null = null
    const rvfc = 'requestVideoFrameCallback' in v
    let frameShown: () => void = () => {}
    const shown = new Promise<void>(ok => { frameShown = ok })
    const handle = rvfc ? v.requestVideoFrameCallback((_n, md) => { frameTime = md.mediaTime; frameShown() }) : 0
    if (Math.abs(v.currentTime - target) > 1e-4) {
      await new Promise<void>(ok => {
        const done = () => { v.removeEventListener('seeked', done); clearTimeout(timer); ok() }
        const timer = setTimeout(done, 3000)
        v.addEventListener('seeked', done)
        v.currentTime = target
      })
    }
    // o frame novo é apresentado logo a seguir ao 'seeked'; dá-lhe um instante para chegar
    // (espera pelo próprio callback, em vez de sondar de 10 em 10 ms; limite de 150 ms como antes)
    if (rvfc && frameTime === null) await Promise.race([shown, new Promise(r => setTimeout(r, 150))])
    if (rvfc && frameTime === null) v.cancelVideoFrameCallback(handle)
    this.cx.drawImage(v, 0, 0, this.w, this.h)
    return resolveFrameTime(frameTime, t)
  }

  /** Frame atual em tons de cinzento (novo buffer de cada vez, para poder ser transferido ao worker). */
  gray(): GrayFrame {
    const d = this.cx.getImageData(0, 0, this.w, this.h).data
    return { g: toGray(d, this.w, this.h), w: this.w, h: this.h, c: toChroma(d, this.w, this.h) }
  }

  /** fps do ficheiro pelos instantes de apresentação, a 0,25× de velocidade. Sem rVFC assume 30. */
  private async detectFps(): Promise<number> {
    const v = this.video
    if (!('requestVideoFrameCallback' in v)) return 30
    const ts: number[] = []
    await new Promise<void>(ok => {
      let fin = false
      const end = () => { if (!fin) { fin = true; ok() } }
      const cb = (_n: number, md: VideoFrameCallbackMetadata) => {
        ts.push(md.mediaTime)
        if (ts.length < 14 && !fin) v.requestVideoFrameCallback(cb)
        else end()
      }
      v.requestVideoFrameCallback(cb)
      v.playbackRate = 0.25
      v.play().catch(end)
      setTimeout(end, 2500)
    })
    v.pause()
    v.playbackRate = 1
    return ts.length > 2 ? fpsFromTimestamps(ts) : 30
  }

  dispose() {
    this.video.removeAttribute('src')
    this.video.load()
    if (this.url) URL.revokeObjectURL(this.url)
  }
}
