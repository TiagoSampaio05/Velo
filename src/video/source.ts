import { toChroma, toGray } from '../tracking/ncc'
import type { GrayFrame } from '../tracking/manager'
import { readMovie, type FilmDate } from './movie'
import { fpsFromTimestamps, resolveFrameTime } from './timebase'

const MAX_SIDE = 720
/** Quanto se espera por um seek (ms); passado este tempo o seek falhou. */
const SEEK_MS = 3000

/** O vídeo abriu mas não dá imagem (ou não se sabem os fps): sem isso não se mede nada. `message` diz ao utilizador o que fazer. */
export class VideoError extends Error {}
const NO_FRAME = 'O iPhone não deixou abrir o vídeo. Toca em Carregar vídeo. Se continuar, desliga o modo de poupança de energia.'
const NO_FPS = 'Não consegui ler os fps deste vídeo, e sem eles as velocidades saíam erradas. Toca em Carregar vídeo. Se continuar, escolhe o ficheiro original (MOV ou MP4).'

const wait = (ms: number) => new Promise<void>(ok => setTimeout(ok, ms))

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
  /** fps do ficheiro (não da gravação); 0 = ainda não se sabem (`prepare` volta a tentar). */
  fps = 0
  /** Dia da filmagem, se o ficheiro o disser. */
  filmDate: FilmDate | null = null
  private measuring = false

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
    // o próprio ficheiro diz os fps; medi-los a reproduzir é só para os que não dizem (o iOS pode recusar o play())
    const info = await readMovie(file)
    this.filmDate = info?.date ?? null
    this.fps = info?.fps ?? await this.measureFps()
  }

  /**
   * Autoriza este vídeo a reproduzir e a dar frames. Tem de ser chamado dentro de um toque, antes de qualquer `await`: em modo de poupança de
   * energia o iOS só aceita o primeiro play() de cada vídeo aí, mesmo sem som, e até lá não descodifica nada. Se resultou, vê-se no `seek`.
   */
  unlock() {
    this.video.play().catch(() => {})
    if (!this.measuring) this.video.pause()
  }

  /** Mostra o frame em t e garante que os fps são conhecidos. Lança `VideoError` se não der. */
  async prepare(t: number): Promise<void> {
    await this.seek(t)
    if (this.fps) return
    this.fps = await this.measureFps()
    if (!this.fps) throw new VideoError(NO_FPS)
    await this.seek(t)
  }

  /**
   * Posiciona no frame que contém o instante t (segundos do ficheiro), desenha-o no canvas e devolve o
   * instante real desse frame (mediaTime do requestVideoFrameCallback). Em vídeos de fps variável, como
   * os do iPhone, o frame nem sempre está em t: o instante nominal k/fps daria velocidades erradas.
   * Só tem sucesso com um frame mesmo desenhado: tenta duas vezes e depois lança `VideoError`.
   */
  async seek(t: number): Promise<number> {
    const first = await this.trySeek(t, false)
    if (first !== null) return first
    // um play() curto acorda o descodificador; só é aceite se o vídeo já foi autorizado por um toque (`unlock`)
    await Promise.race([this.video.play().catch(() => {}), wait(1000)])
    this.video.pause()
    const again = await this.trySeek(t, true)
    if (again === null) throw new VideoError(NO_FRAME)
    return again
  }

  /** Uma tentativa de seek; null se passou o tempo ou se não ficou nenhum frame desenhado. */
  private async trySeek(t: number, force: boolean): Promise<number | null> {
    const v = this.video
    this.cx.clearRect(0, 0, this.w, this.h)
    // um quarto de frame para dentro do intervalo evita cair no frame anterior por arredondamento
    const target = Math.max(0, Math.min(this.duration, t + (this.fps ? 0.25 / this.fps : 0)))
    let frameTime: number | null = null
    const rvfc = 'requestVideoFrameCallback' in v
    let frameShown: () => void = () => {}
    const shown = new Promise<void>(ok => { frameShown = ok })
    const handle = rvfc ? v.requestVideoFrameCallback((_n, md) => { frameTime = md.mediaTime; frameShown() }) : 0
    const move = force || Math.abs(v.currentTime - target) > 1e-4
    const ready = await new Promise<boolean>(ok => {
      let seeked = !move
      const end = (r: boolean) => { for (const e of ['seeked', 'loadeddata', 'canplay', 'error']) v.removeEventListener(e, check); clearTimeout(timer); ok(r) }
      const check = (e?: Event) => {
        if (e?.type === 'seeked') seeked = true
        if (v.error) end(false)
        else if (seeked && v.readyState >= 2) end(true) // HAVE_CURRENT_DATA: há um frame neste instante
      }
      const timer = setTimeout(() => end(false), SEEK_MS)
      for (const e of ['seeked', 'loadeddata', 'canplay', 'error']) v.addEventListener(e, check)
      if (move) v.currentTime = target; else check()
    })
    // o frame novo é apresentado logo a seguir ao 'seeked'; dá-lhe um instante para chegar
    // (espera pelo próprio callback, em vez de sondar de 10 em 10 ms; limite de 150 ms como antes)
    if (ready && rvfc && frameTime === null) await Promise.race([shown, wait(150)])
    if (rvfc && frameTime === null) v.cancelVideoFrameCallback(handle)
    if (!ready) return null
    this.cx.drawImage(v, 0, 0, this.w, this.h)
    // sem frame o drawImage não desenha nada e não se queixa; uma imagem preta é opaca, por isso passa
    if (this.cx.getImageData(this.w >> 1, this.h >> 1, 1, 1).data[3] === 0) return null
    return resolveFrameTime(frameTime, t)
  }

  /** Frame atual em tons de cinzento (novo buffer de cada vez, para poder ser transferido ao worker). */
  gray(): GrayFrame {
    const d = this.cx.getImageData(0, 0, this.w, this.h).data
    return { g: toGray(d, this.w, this.h), w: this.w, h: this.h, c: toChroma(d, this.w, this.h) }
  }

  /** fps do ficheiro pelos instantes de apresentação, a 0,25× de velocidade; 0 se o navegador não os der ou recusar o play(). */
  private async measureFps(): Promise<number> {
    const v = this.video
    if (!('requestVideoFrameCallback' in v)) return 0
    const ts: number[] = []
    this.measuring = true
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
    this.measuring = false
    v.pause()
    v.playbackRate = 1
    return ts.length > 2 ? fpsFromTimestamps(ts) ?? 0 : 0
  }

  dispose() {
    this.video.removeAttribute('src')
    this.video.load()
    if (this.url) URL.revokeObjectURL(this.url)
  }
}
