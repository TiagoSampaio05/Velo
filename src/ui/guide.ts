import { el } from './dom'
import { getPref, setPref } from './prefs'
import { mdSections, mdToHtml } from './md'
import { openModal } from './overlay'

const SEEN = 'velo.guia'

/** Passos do guia: os ficheiros docs/guia/0*.md por ordem do nome (o mesmo texto serve ao README). */
const files = import.meta.glob('../../docs/guia/0*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

export interface GuideStep { title: string; html: string }
export const guideSteps = (): GuideStep[] =>
  Object.keys(files).sort().map(k => {
    const { title, intro, sections } = mdSections(files[k]!)
    return { title, html: mdToHtml([intro, ...[...sections].map(([h, b]) => `## ${h}\n${b}`)].join('\n\n')) }
  })

/** Mostra o guia (3 ou 4 ecrãs curtos). Fechá-lo, por qualquer via, conta como visto. */
export function showGuide(): void {
  const steps = guideSteps()
  if (!steps.length) return
  let i = 0
  const c = el(`<div class="modal-body guide">
    <p class="eyebrow" id="gStep"></p><h2 id="gTitle"></h2><div id="gBody" class="guide-text" tabindex="0"></div>
    <div class="guide-dots" id="gDots" aria-hidden="true">${steps.map(() => '<i></i>').join('')}</div>
    <div class="guide-actions"><button class="btn secondary" id="gPrev">Anterior</button><button class="btn primary" id="gNext" data-autofocus>Seguinte</button></div>
    <button class="text-btn" id="gSkip">Saltar</button>
  </div>`)
  const close = openModal(c, 'Como filmar', () => setPref(SEEN, '1'))
  const q = <T extends HTMLElement>(s: string) => c.querySelector<T>(s)!
  const paint = () => {
    const s = steps[i]!
    q('#gStep').textContent = `Como filmar · ${i + 1} de ${steps.length}`
    q('#gTitle').textContent = s.title
    q('#gBody').innerHTML = s.html; q('#gBody').scrollTop = 0
    q<HTMLButtonElement>('#gPrev').disabled = i === 0
    q('#gNext').textContent = i === steps.length - 1 ? 'Percebi' : 'Seguinte'
    q('#gSkip').classList.toggle('hidden', i === steps.length - 1)
    c.querySelectorAll('#gDots i').forEach((d, k) => d.classList.toggle('on', k === i))
  }
  q('#gPrev').addEventListener('click', () => { i = Math.max(0, i - 1); paint() })
  q('#gNext').addEventListener('click', () => { if (i === steps.length - 1) close(); else { i++; paint() } })
  q('#gSkip').addEventListener('click', close)
  paint()
}

/** "Como fazer uma semana de testes" (docs/guia/semana-de-testes.md), numa janela. */
const testWeekMd = import.meta.glob('../../docs/guia/semana-de-testes.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
export const testWeekGuide = (): GuideStep => {
  const { title, intro, sections } = mdSections(Object.values(testWeekMd)[0]!)
  return { title, html: mdToHtml([intro, ...[...sections].map(([h, b]) => `## ${h}\n${b}`)].join('\n\n')) }
}
const halfSquatMd = import.meta.glob('../../docs/guia/meio-agachamento.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
/** "Meio agachamento: que profundidade" (docs/guia/meio-agachamento.md). */
export const halfSquatGuide = (): GuideStep => {
  const { title, intro, sections } = mdSections(Object.values(halfSquatMd)[0]!)
  return { title, html: mdToHtml([intro, ...[...sections].map(([h, b]) => `## ${h}\n${b}`)].join('\n\n')) }
}
const frontMd = import.meta.glob('../../docs/guia/filmar-de-frente.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
/** "Filmar de frente" (docs/guia/filmar-de-frente.md). */
export const frontGuide = (): GuideStep => {
  const { title, intro, sections } = mdSections(Object.values(frontMd)[0]!)
  return { title, html: mdToHtml([intro, ...[...sections].map(([h, b]) => `## ${h}\n${b}`)].join('\n\n')) }
}
const installMd = import.meta.glob('../../docs/guia/instalar.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
/** "Instalar no ecrã principal" (docs/guia/instalar.md). */
export const installGuide = (): GuideStep => {
  const { title, intro, sections } = mdSections(Object.values(installMd)[0]!)
  return { title, html: mdToHtml([intro, ...[...sections].map(([h, b]) => `## ${h}\n${b}`)].join('\n\n')) }
}
const showOne = (g: GuideStep) => {
  const c = el(`<div class="modal-body guide"><p class="eyebrow">Guia</p><h2></h2><div class="guide-text" tabindex="0"></div><div class="guide-actions"><button class="btn primary" data-autofocus>Percebi</button></div></div>`)
  c.querySelector('h2')!.textContent = g.title
  c.querySelector('.guide-text')!.innerHTML = g.html
  const close = openModal(c, g.title)
  c.querySelector('button')!.addEventListener('click', close)
}
export const showTestWeekGuide = (): void => showOne(testWeekGuide())
export const showHalfSquatGuide = (): void => showOne(halfSquatGuide())
export const showFrontGuide = (): void => showOne(frontGuide())
export const showInstallGuide = (): void => showOne(installGuide())

/** Na primeira utilização mostra o guia uma vez; depois só em "Mais". */
export function maybeShowGuide(): void {
  if (getPref(SEEN) !== '1') showGuide()
}
