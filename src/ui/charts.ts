import type { DropResult } from '../analysis/dropTest'
import type { LoadPoint } from '../analysis/history'
import type { Fit } from '../analysis/profiles'
import { isCounted, type LiftResult, type Rep } from '../analysis/lift'
import type { Trajectory } from '../analysis/trajectory'
import { esc } from './dom'
import { fmt } from './format'

/** Escolhe um passo "redondo" (1, 2, 2,5, 5 × 10ⁿ) para cerca de n divisões em span. */
export function niceStep(span: number, n = 4): number {
  const raw = span / n
  const p = 10 ** Math.floor(Math.log10(raw))
  const f = raw / p
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p
}

/** Casas decimais para as marcas de um eixo com este passo (0,25 pede 2; 0,5 ou 1 pedem 1), para não arredondar 0,75 a 0,8. */
export const tickDecimals = (step: number): number => (Math.abs(step * 10 - Math.round(step * 10)) < 1e-9 ? 1 : 2)

/** Redesenha `draw(w, h)` no contentor sempre que a largura muda (gráficos em px reais, sem distorção). */
export function responsive(box: HTMLElement, h: number, draw: (w: number, h: number) => string): () => void {
  const paint = () => { const w = box.clientWidth; if (w > 0) box.innerHTML = draw(w, h) }
  paint()
  const ro = new ResizeObserver(paint)
  ro.observe(box)
  return () => ro.disconnect()
}

/** Rótulo curto de uma subida não contada, para caber no gráfico. */
const shortLabel = (r?: string) => esc(r === 'tirar da barra' ? 'tirar' : r ?? 'excluída')

const AX = 'fill="var(--muted)" font-family="DM Sans,system-ui,sans-serif" font-size="13"'

/**
 * Velocidade vertical ao longo do tempo; subidas contadas sombreadas a verde com o pico assinalado, as não contadas a cinzento
 * com o rótulo ("tirar da barra", "pousar", "ajuste"). Cada subida tem uma zona tocável (`data-asc`) para a incluir ou excluir.
 */
export function velocityChart(r: LiftResult, asc: Rep[], w: number, h: number): string {
  const L = 46, B = 28, T = 8, R = 10
  const pw = w - L - R, ph = h - T - B
  const tMax = r.t[r.t.length - 1] || 1
  const vAbs = Math.max(0.5, ...r.v.map(Math.abs))
  const step = niceStep(vAbs * 2, 4)
  const top = Math.ceil(vAbs / step) * step
  const X = (t: number) => L + (t / tMax) * pw
  const Y = (v: number) => T + ((top - v) / (2 * top)) * ph
  let s = `<svg width="${w}" height="${h}" role="group" aria-label="Velocidade vertical da barra ao longo do tempo, com as subidas assinaladas">`
  for (let v = -top; v <= top + 1e-9; v += step)
    s += `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" ${AX}>${fmt(v, tickDecimals(step))}</text>`
  asc.forEach(p => {
    const on = isCounted(p)
    s += `<rect x="${X(r.t[p.s]!)}" y="${T}" width="${Math.max(2, X(r.t[p.e]!) - X(r.t[p.s]!))}" height="${ph}" fill="${on ? 'var(--accent)' : 'var(--muted)'}" opacity="${on ? '.18' : '.22'}"/>`
  })
  s += `<line x1="${L}" x2="${w - R}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--ink)" stroke-opacity=".6"/>`
  const stride = Math.max(1, Math.floor(r.v.length / pw))
  let d = ''
  for (let i = 0; i < r.v.length; i += stride) d += `${d ? 'L' : 'M'}${X(r.t[i]!).toFixed(1)} ${Y(r.v[i]!).toFixed(1)}`
  s += `<path d="${d}" fill="none" stroke="var(--chart-line)" stroke-width="2.5" stroke-linejoin="round"/>`
  let n = 0
  asc.forEach((p, i) => {
    const on = isCounted(p)
    const x0 = X(r.t[p.s]!), x1 = X(r.t[p.e]!), mid = (x0 + x1) / 2
    s += `<circle cx="${X(r.t[p.pk]!)}" cy="${Y(r.v[p.pk]!)}" r="5" fill="${on ? 'var(--accent-strong)' : 'var(--muted)'}" stroke="var(--panel)" stroke-width="2"/>`
    // o rótulo fica dentro do gráfico (nunca por cima do eixo) e os das não contadas descem um nível para não tocar nos números
    const txt = on ? String(++n) : shortLabel(p.rotulo)
    s += `<text x="${Math.min(w - R - 14, Math.max(L + 14, mid))}" y="${T + (on ? 13 : 26)}" text-anchor="middle" ${AX}>${txt}</text>`
    // zona tocável, com pelo menos 32 px de largura (um dedo)
    const hw = Math.max(32, x1 - x0)
    s += `<rect data-asc="${i}" role="button" tabindex="0" aria-label="${on ? 'Excluir' : 'Incluir'} a subida ${i + 1}" x="${mid - hw / 2}" y="${T}" width="${hw}" height="${ph}" fill="transparent" style="cursor:pointer"/>`
  })
  const xs = niceStep(tMax, 5)
  for (let t = 0; t <= tMax + 1e-9; t += xs) s += `<text x="${X(t)}" y="${h - 6}" text-anchor="${t === 0 ? 'start' : 'middle'}" ${AX}>${fmt(t, xs < 1 ? 1 : 0)} s</text>`
  return s + '</svg>'
}

/** Trajetória da barra em cm, com a mesma escala nos dois eixos. A melhor repetição a cheio, as outras contadas ao fundo e as não contadas a cinzento tracejado com o rótulo. `best` é o índice em `asc` (−1 se não há). */
export function pathChart(r: LiftResult, asc: Rep[], best: number, w: number, h: number): string {
  const L = 46, B = 8, T = 8, R = 10
  /** Margem de cada lado para os rótulos das não contadas, que ficam por fora de todas as linhas. */
  const pad = asc.some(p => !isCounted(p)) ? 60 : 0
  const pw = w - L - R, ph = h - T - B
  const cm = (a: number) => a * 100
  const paths = asc.map(p => {
    const pts: Array<[number, number]> = []
    for (let i = p.s; i <= p.e; i++) pts.push([cm(r.x[i]! - r.x[p.s]!), cm(r.y[i]! - r.y[p.s]!)])
    return pts
  })
  const all = paths.flat()
  if (!all.length) return ''
  const xmin = Math.min(...all.map(p => p[0])), xmax = Math.max(...all.map(p => p[0]))
  const ymax = Math.max(...all.map(p => p[1])), ymin = Math.min(0, ...all.map(p => p[1]))
  const spanY = Math.max(10, ymax - ymin), spanX = Math.max(10, xmax - xmin)
  const k = Math.min((pw - 2 * pad) / spanX, ph / spanY)
  const x0 = L + pw / 2 - ((xmin + xmax) / 2) * k
  const X = (x: number) => x0 + x * k
  const Y = (y: number) => T + ph - (y - ymin) * k
  let s = `<svg width="${w}" height="${h}" role="img" aria-label="Trajetória da barra em centímetros, com a mesma escala na vertical e na horizontal">`
  const step = niceStep(spanY, 4)
  for (let v = Math.ceil(ymin / step) * step; v <= ymax + 1e-9; v += step)
    s += `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" ${AX}>${fmt(v, 0)}</text>`
  const line = (pts: Array<[number, number]>, sw: number, o: number) =>
    `<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('')}" fill="none" stroke="var(--chart-line)" stroke-width="${sw}" stroke-opacity="${o}" stroke-linecap="round" stroke-linejoin="round"/>`
  const labels: Array<{ y: number; left: boolean; text: string }> = []
  paths.forEach((p, i) => {
    if (isCounted(asc[i]!)) { if (i !== best) s += line(p, 2, 0.35); return }
    const end = p[p.length - 1]!
    s += `<path d="${p.map((q, k) => `${k ? 'L' : 'M'}${X(q[0]).toFixed(1)} ${Y(q[1]).toFixed(1)}`).join('')}" fill="none" stroke="var(--muted)" stroke-width="2.5" stroke-dasharray="5 4" stroke-linecap="round"/>`
    labels.push({ y: Y(end[1]) + 4, left: end[0] < 0, text: shortLabel(asc[i]!.rotulo) })
  })
  for (const left of [true, false]) { // cada rótulo do lado da sua linha, um por linha de texto
    let above = 0
    for (const l of labels.filter(q => q.left === left).sort((p, q) => p.y - q.y)) {
      above = Math.max(l.y, above + 16, 14)
      s += `<text x="${left ? X(xmin) - 6 : X(xmax) + 6}" y="${above}" text-anchor="${left ? 'end' : 'start'}" ${AX}>${l.text}</text>`
    }
  }
  const b = best >= 0 ? paths[best]! : null
  if (b) {
    s += line(b, 3.5, 1)
    s += `<circle cx="${X(b[0]![0])}" cy="${Y(b[0]![1])}" r="5" fill="var(--accent-strong)"/><circle cx="${X(b[b.length - 1]![0])}" cy="${Y(b[b.length - 1]![1])}" r="5" fill="var(--accent-strong)"/>`
  }
  return s + '</svg>'
}

/** Inclinação da barra na vista de frente (altura esquerda − direita, em cm, positiva = esquerda mais alta) ao longo do tempo; subidas sombreadas como na velocidade. */
export function tiltChart(t: number[], tilt: number[], asc: Rep[], w: number, h: number): string {
  const L = 46, B = 28, T = 8, R = 10
  const pw = w - L - R, ph = h - T - B
  const tMax = t[t.length - 1] || 1
  const vAbs = Math.max(2, ...tilt.map(Math.abs))
  const step = niceStep(vAbs * 2, 4)
  const top = Math.ceil(vAbs / step) * step
  const X = (x: number) => L + (x / tMax) * pw
  const Y = (v: number) => T + ((top - v) / (2 * top)) * ph
  let s = `<svg width="${w}" height="${h}" role="img" aria-label="Inclinação da barra, diferença de altura entre o lado esquerdo e o direito, em centímetros, ao longo do tempo">`
  for (let v = -top; v <= top + 1e-9; v += step)
    s += `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" ${AX}>${fmt(v, tickDecimals(step))}</text>`
  for (const p of asc) {
    const on = isCounted(p)
    s += `<rect x="${X(t[p.s]!)}" y="${T}" width="${Math.max(2, X(t[p.e]!) - X(t[p.s]!))}" height="${ph}" fill="${on ? 'var(--accent)' : 'var(--muted)'}" opacity="${on ? '.18' : '.22'}"/>`
  }
  s += `<line x1="${L}" x2="${w - R}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--ink)" stroke-opacity=".6"/>`
  const stride = Math.max(1, Math.floor(tilt.length / pw))
  let d = ''
  for (let i = 0; i < tilt.length; i += stride) d += `${d ? 'L' : 'M'}${X(t[i]!).toFixed(1)} ${Y(tilt[i]!).toFixed(1)}`
  s += `<path d="${d}" fill="none" stroke="var(--chart-line)" stroke-width="2.5" stroke-linejoin="round"/>`
  const xs = niceStep(tMax, 5)
  for (let x = 0; x <= tMax + 1e-9; x += xs) s += `<text x="${X(x)}" y="${h - 6}" text-anchor="${x === 0 ? 'start' : 'middle'}" ${AX}>${fmt(x, xs < 1 ? 1 : 0)} s</text>`
  return s + '</svg>'
}

/** Velocidade vertical da queda (descendente para baixo), com a janela usada no ajuste de g sombreada. */
export function dropChart(tr: Trajectory, d: DropResult, w: number, h: number): string {
  const L = 46, B = 28, T = 8, R = 10
  const pw = w - L - R, ph = h - T - B
  const tMax = tr.t[tr.t.length - 1] || 1
  const vMin = Math.min(-1, ...tr.v), vMax = Math.max(0.5, ...tr.v)
  const step = niceStep(vMax - vMin, 4)
  const lo = Math.floor(vMin / step) * step, hi = Math.ceil(vMax / step) * step
  const X = (t: number) => L + (t / tMax) * pw
  const Y = (v: number) => T + ((hi - v) / (hi - lo)) * ph
  let s = `<svg width="${w}" height="${h}" role="img" aria-label="Velocidade vertical da bola ao longo do tempo, com a janela do ajuste de g sombreada">`
  for (let v = lo; v <= hi + 1e-9; v += step)
    s += `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" ${AX}>${fmt(v, tickDecimals(step))}</text>`
  s += `<rect x="${X(tr.t[d.s]!)}" y="${T}" width="${Math.max(2, X(tr.t[d.e]!) - X(tr.t[d.s]!))}" height="${ph}" fill="var(--accent)" opacity=".18"/>`
  const stride = Math.max(1, Math.floor(tr.v.length / pw))
  let p = ''
  for (let i = 0; i < tr.v.length; i += stride) p += `${p ? 'L' : 'M'}${X(tr.t[i]!).toFixed(1)} ${Y(tr.v[i]!).toFixed(1)}`
  s += `<path d="${p}" fill="none" stroke="var(--chart-line)" stroke-width="2.5" stroke-linejoin="round"/>`
  const xs = niceStep(tMax, 5)
  for (let t = 0; t <= tMax + 1e-9; t += xs) s += `<text x="${X(t)}" y="${h - 6}" text-anchor="${t === 0 ? 'start' : 'middle'}" ${AX}>${fmt(t, xs < 1 ? 2 : 0)} s</text>`
  return s + '</svg>'
}

/** Velocidade (melhor VMP ou pico) por carga, com a reta de mínimos quadrados a tracejado. */
export function loadVelocityChart(points: LoadPoint[], fit: Fit | null, w: number, h: number): string {
  const L = 46, B = 30, T = 10, R = 14
  const pw = w - L - R, ph = h - T - B
  const loads = points.map(p => p.load)
  const lo = Math.min(...loads), hi = Math.max(...loads)
  const pad = Math.max(5, (hi - lo) * 0.1)
  const x0 = lo - pad, x1 = hi + pad
  const vTop = Math.max(...points.map(p => p.v), fit ? fit.a + fit.b * x0 : 0)
  const step = niceStep(vTop, 4)
  const top = Math.ceil(vTop / step) * step
  const X = (l: number) => L + ((l - x0) / (x1 - x0)) * pw
  const Y = (v: number) => T + ((top - v) / top) * ph
  let s = `<svg width="${w}" height="${h}" role="img" aria-label="Melhor velocidade por carga, com a reta de ajuste">`
  for (let v = 0; v <= top + 1e-9; v += step)
    s += `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" ${AX}>${fmt(v, tickDecimals(step))}</text>`
  const xs = niceStep(x1 - x0, 5)
  for (let l = Math.ceil(x0 / xs) * xs; l <= x1 + 1e-9; l += xs) s += `<text x="${X(l)}" y="${h - 8}" text-anchor="middle" ${AX}>${fmt(l, 0)}</text>`
  if (fit) s += `<line x1="${X(x0)}" y1="${Y(fit.a + fit.b * x0)}" x2="${X(x1)}" y2="${Y(fit.a + fit.b * x1)}" stroke="var(--accent-strong)" stroke-width="2.5" stroke-dasharray="6 5"/>`
  for (const p of points) s += `<circle cx="${X(p.load)}" cy="${Y(p.v)}" r="7" fill="var(--chart-line)" stroke="var(--panel)" stroke-width="3"><title>${fmt(p.load, 1)} kg: ${fmt(p.v)} m/s</title></circle>`
  return s + '</svg>'
}

/** `semVideo`: a carga máxima da semana foi registada sem vídeo (não há velocidade): barra tracejada e losango, com a legenda sem vídeo. */
export interface WeekPoint { label: string; load: number | null; v: number | null; semVideo?: boolean }

/**
 * Evolução entre semanas de testes: barras com a carga máxima (kg, eixo da esquerda) e linha com a velocidade da repetição
 * máxima (m/s, eixo da direita), uma coluna por semana.
 */
export function weeksChart(points: WeekPoint[], w: number, h: number): string {
  const L = 46, R = 46, T = 30, B = 30
  const pw = w - L - R, ph = h - T - B
  const n = points.length
  const loadTop = Math.max(1, ...points.map(p => p.load ?? 0)), lStep = niceStep(loadTop, 4), lTop = Math.ceil(loadTop / lStep) * lStep
  const vMax = Math.max(0.1, ...points.map(p => p.v ?? 0)), vStep = niceStep(vMax, 4), vTop = Math.ceil(vMax / vStep) * vStep
  const cx = (i: number) => L + ((i + 0.5) / n) * pw
  const bw = Math.min(54, (pw / n) * 0.5)
  const YL = (l: number) => T + ph - (l / lTop) * ph, YV = (v: number) => T + ph - (v / vTop) * ph
  let s = `<svg width="${w}" height="${h}" role="img" aria-label="Carga máxima e velocidade da repetição máxima em cada semana de testes">`
  for (let l = 0; l <= lTop + 1e-9; l += lStep)
    s += `<line x1="${L}" x2="${w - R}" y1="${YL(l)}" y2="${YL(l)}" stroke="var(--line)"/><text x="${L - 6}" y="${YL(l) + 4}" text-anchor="end" ${AX}>${fmt(l, 0)}</text>`
  for (let v = 0; v <= vTop + 1e-9; v += vStep) s += `<text x="${w - R + 6}" y="${YV(v) + 4}" ${AX}>${fmt(v, tickDecimals(vStep))}</text>`
  s += `<text x="${L - 6}" y="10" text-anchor="end" ${AX}>kg</text><text x="${w - R + 6}" y="10" ${AX}>m/s</text>`
  points.forEach((p, i) => {
    s += `<text x="${cx(i)}" y="${h - 8}" text-anchor="middle" ${AX}>${esc(p.label)}</text>`
    if (p.load !== null && p.semVideo) s += `<rect x="${cx(i) - bw / 2}" y="${YL(p.load)}" width="${bw}" height="${T + ph - YL(p.load)}" fill="none" stroke="var(--accent-strong)" stroke-width="2" stroke-dasharray="5 4"><title>${fmt(p.load, 1)} kg (sem vídeo)</title></rect><path d="M${cx(i)} ${YL(p.load) - 7}l7 7l-7 7l-7 -7z" fill="var(--panel)" stroke="var(--accent-strong)" stroke-width="2"/><text x="${cx(i)}" y="${T + ph - 6}" text-anchor="middle" ${AX}>${fmt(p.load, 1)}</text>`
    else if (p.load !== null) s += `<rect x="${cx(i) - bw / 2}" y="${YL(p.load)}" width="${bw}" height="${T + ph - YL(p.load)}" fill="var(--accent)" opacity=".28"><title>${fmt(p.load, 1)} kg</title></rect><text x="${cx(i)}" y="${T + ph - 6}" text-anchor="middle" ${AX}>${fmt(p.load, 1)}</text>`
  })
  const pts = points.map((p, i) => (p.v === null ? null : [cx(i), YV(p.v)] as const))
  let d = ''
  pts.forEach(p => { if (p) d += `${d ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}` })
  if (d) s += `<path d="${d}" fill="none" stroke="var(--chart-line)" stroke-width="2.5" stroke-linejoin="round"/>`
  points.forEach((p, i) => { if (p.v !== null) s += `<circle cx="${cx(i)}" cy="${YV(p.v)}" r="6" fill="var(--accent-strong)" stroke="var(--panel)" stroke-width="2"><title>${fmt(p.v)} m/s</title></circle><text x="${cx(i)}" y="${Math.max(T - 2, YV(p.v) - 10)}" text-anchor="middle" ${AX}>${fmt(p.v)}</text>` })
  if (points.some(p => p.semVideo)) s += `<text x="${w / 2}" y="10" text-anchor="middle" ${AX}>◇ sem vídeo (só carga)</text>`
  return s + '</svg>'
}
