import type { VideoSource } from '../video/source'

export interface Pt { x: number; y: number }

/**
 * Canvas que mostra o frame atual do vídeo com sobreposições (disco, alvo, trajetória) e uma lupa
 * para escolher pontos com o dedo: carregar mostra a lupa, arrastar afina, largar confirma.
 */
export class FrameCanvas {
  readonly el = document.createElement('canvas')
  private cx = this.el.getContext('2d')!
  disc: (Pt & { r: number }) | null = null
  /** O disco do outro lado da barra, a tracejado, se se viu. */
  back: (Pt & { r: number }) | null = null
  /** Vista de frente: os dois discos, como retângulos (x, y = centro). */
  boxes: Array<Pt & { w: number; h: number }> = []
  /** Marca o alvo (centro do modelo de seguimento). */
  target: Pt | null = null
  path: Pt[] = []
  /** Pontos de referência de escala (teste de queda), unidos por uma linha. */
  ref: Pt[] = []
  private loupe: Pt | null = null
  private pickCb: ((p: Pt) => void) | null = null
  /** Largura de linha em px de canvas, proporcional ao tamanho do vídeo. */
  private get lw() { return Math.max(2, this.el.width / 300) }

  private src: VideoSource

  constructor(src: VideoSource) {
    this.src = src
    this.el.width = src.w
    this.el.height = src.h
    this.el.addEventListener('pointerdown', e => {
      if (!this.pickCb) return
      e.preventDefault()
      this.el.setPointerCapture(e.pointerId)
      this.loupe = this.pt(e)
      this.render()
    })
    this.el.addEventListener('pointermove', e => { if (this.loupe) { this.loupe = this.pt(e); this.render() } })
    this.el.addEventListener('pointerup', () => {
      if (!this.loupe) return
      const p = this.loupe
      this.loupe = null
      this.render()
      this.pickCb?.(p)
    })
    this.el.addEventListener('pointercancel', () => { this.loupe = null; this.render() })
    // manter premido nunca seleciona nem abre o menu/lupa do iOS
    for (const ev of ['contextmenu', 'gesturestart', 'selectstart', 'dragstart']) this.el.addEventListener(ev, e => e.preventDefault())
  }

  /** Liga ou desliga a escolha de um ponto por toque. */
  pick(cb: ((p: Pt) => void) | null) {
    this.pickCb = cb
    this.el.parentElement?.classList.toggle('picking', cb !== null)
  }

  private pt(e: PointerEvent): Pt {
    const b = this.el.getBoundingClientRect()
    return { x: ((e.clientX - b.left) * this.el.width) / b.width, y: ((e.clientY - b.top) * this.el.height) / b.height }
  }

  render() {
    const { cx, el, lw } = this
    cx.clearRect(0, 0, el.width, el.height) // sem imagem por baixo, as sobreposições acumulavam-se
    cx.drawImage(this.src.canvas, 0, 0)
    if (this.path.length > 1) {
      cx.strokeStyle = '#c5f36b'; cx.lineWidth = lw; cx.lineJoin = 'round'; cx.beginPath()
      this.path.forEach((p, i) => (i ? cx.lineTo(p.x, p.y) : cx.moveTo(p.x, p.y)))
      cx.stroke()
    }
    if (this.ref.length) {
      cx.strokeStyle = '#fff'; cx.fillStyle = '#fff'; cx.lineWidth = lw
      if (this.ref[1]) { cx.beginPath(); cx.moveTo(this.ref[0]!.x, this.ref[0]!.y); cx.lineTo(this.ref[1].x, this.ref[1].y); cx.stroke() }
      for (const p of this.ref) { cx.beginPath(); cx.arc(p.x, p.y, lw * 3, 0, 7); cx.fill() }
    }
    if (this.disc) {
      const d = this.disc
      cx.strokeStyle = '#c5f36b'; cx.lineWidth = lw * 1.5
      cx.beginPath(); cx.arc(d.x, d.y, d.r, 0, 7); cx.stroke()
      this.cross(d.x, d.y, Math.max(8, d.r * 0.15))
    }
    for (const b of this.boxes) {
      cx.strokeStyle = '#c5f36b'; cx.lineWidth = lw * 1.5
      cx.strokeRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h)
      this.cross(b.x, b.y, Math.max(8, b.h * 0.08))
    }
    if (this.back) {
      const b = this.back
      cx.save(); cx.setLineDash([lw * 3, lw * 2]); cx.strokeStyle = '#7cc4ff'; cx.lineWidth = lw * 1.5
      cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, 7); cx.stroke(); cx.restore()
    }
    if (this.target) {
      cx.fillStyle = '#c5f36b'; cx.strokeStyle = '#1e261e'; cx.lineWidth = lw
      cx.beginPath(); cx.arc(this.target.x, this.target.y, lw * 3.5, 0, 7); cx.fill(); cx.stroke()
    }
    if (this.loupe) this.drawLoupe(this.loupe, el)
  }

  private cross(x: number, y: number, s: number) {
    const { cx, lw } = this
    cx.strokeStyle = '#c5f36b'; cx.lineWidth = lw
    cx.beginPath(); cx.moveTo(x - s, y); cx.lineTo(x + s, y); cx.moveTo(x, y - s); cx.lineTo(x, y + s); cx.stroke()
  }

  /** Lupa por cima do dedo (o dedo tapava o disco): ×2,5, com uma cruz no ponto, que fica onde se larga. Vira para baixo junto ao topo. */
  private drawLoupe(p: Pt, el: HTMLCanvasElement) {
    const { cx } = this
    const r = Math.round(Math.min(el.width, el.height) * 0.16), z = 2.5
    const lx = Math.max(r + 4, Math.min(el.width - r - 4, p.x))
    const up = p.y - 1.5 * r - 8
    const ly = up >= r + 4 ? up : Math.min(el.height - r - 4, p.y + 1.5 * r + 8)
    cx.save(); cx.beginPath(); cx.arc(lx, ly, r, 0, 7); cx.clip()
    cx.imageSmoothingEnabled = false
    cx.drawImage(this.src.canvas, p.x - r / z, p.y - r / z, (2 * r) / z, (2 * r) / z, lx - r, ly - r, 2 * r, 2 * r)
    cx.restore()
    cx.strokeStyle = '#fff'; cx.lineWidth = 3; cx.beginPath(); cx.arc(lx, ly, r, 0, 7); cx.stroke()
    cx.strokeStyle = '#e01f26'; cx.lineWidth = 2; cx.beginPath()
    cx.moveTo(lx - r * 0.35, ly); cx.lineTo(lx + r * 0.35, ly); cx.moveTo(lx, ly - r * 0.35); cx.lineTo(lx, ly + r * 0.35); cx.stroke()
  }
}
