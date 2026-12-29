import metricsMd from '../../docs/guia/metricas.md?raw'
import { el } from './dom'
import { mdSections, mdToHtml } from './md'
import { openModal } from './overlay'

export type MetricKey = 'vm' | 'vmp' | 'pico' | 'perda' | 'forca' | 'potencia' | 'deslocamento' | 'descida' | 'rm'

/** Título de cada métrica em docs/guia/metricas.md (a explicação vive lá, partilhada com o README). */
const HEADING: Record<MetricKey, string> = { vm: 'VM', vmp: 'VMP', pico: 'Pico', perda: 'Perda de velocidade', forca: 'Força', potencia: 'Potência', deslocamento: 'Deslocamento', descida: 'Descida', rm: '1RM estimado' }

const { sections } = mdSections(metricsMd)
const caveat = mdSections(metricsMd).intro

/** Texto da métrica: título completo e corpo em HTML. null se a secção não existir. */
export function metricText(key: MetricKey): { title: string; html: string } | null {
  for (const [h, body] of sections) if (h === HEADING[key] || h.startsWith(`${HEADING[key]} ·`)) return { title: h, html: mdToHtml(body) }
  return null
}

export function showMetric(key: MetricKey): void {
  const t = metricText(key)
  if (!t) return
  const c = el(`<div class="modal-body"><h2>${t.title}</h2>${t.html}<p class="muted small-copy">${caveat}</p><button class="btn primary" data-autofocus>Percebi</button></div>`)
  const close = openModal(c, t.title)
  c.querySelector('button')!.addEventListener('click', close)
}
