import { el, q } from './dom'

export type ScreenName = 'home' | 'new' | 'calibration' | 'processing' | 'results' | 'sprint' | 'history' | 'settings'
export interface Screen { el: HTMLElement; destroy?: () => void }

const TITLES: Record<ScreenName, string> = {
  home: 'Início', new: 'Nova análise', calibration: 'Nova análise · Calibração', processing: 'Nova análise · A analisar',
  results: 'Resultados', sprint: 'Sprint', history: 'Histórico', settings: 'Definições',
}
/** Ecrã do menu que fica ativo para cada ecrã. */
const NAV: Record<ScreenName, ScreenName> = {
  home: 'home', new: 'new', calibration: 'new', processing: 'new', results: 'new', sprint: 'sprint', history: 'history', settings: 'settings',
}

const builders: Partial<Record<ScreenName, () => Screen | Promise<Screen>>> = {}
export const register = (name: ScreenName, b: () => Screen | Promise<Screen>) => { builders[name] = b }

let current: Screen | null = null
let content: HTMLElement

const THEME_KEY = 'velo.theme'
function applyTheme(dark: boolean) {
  document.body.classList.toggle('dark', dark)
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#141914' : '#f4f5f1')
}

/** Mostra um ecrã, destruindo o anterior (para cancelar trabalho em curso). */
export async function navigate(name: ScreenName): Promise<void> {
  current?.destroy?.()
  current = null
  const build = builders[name]
  if (!build) return
  const s = await build()
  current = s
  s.el.classList.add('screen', 'active')
  content.replaceChildren(s.el)
  q(document.body, '#crumb-title').textContent = TITLES[name]
  document.querySelectorAll<HTMLElement>('[data-screen]').forEach(b => b.classList.toggle('active', b.dataset.screen === NAV[name]))
  window.scrollTo({ top: 0 })
}

/** Constrói a estrutura fixa (menu lateral, barra de topo, navegação móvel) e liga a navegação. */
export function mountShell(root: HTMLElement) {
  const items: Array<[ScreenName, string, string, string]> = [
    ['home', '⌂', 'Início', 'Início'], ['new', '＋', 'Nova análise', 'Analisar'], ['sprint', '↝', 'Sprint', 'Sprint'],
    ['history', '◷', 'Histórico', 'Histórico'], ['settings', '⚙', 'Definições', 'Mais'],
  ]
  const shell = el(`<div class="app-shell">
    <aside class="rail">
      <a class="brand" href="./" aria-label="Velo início"><span class="brand-mark">v.</span><span>VELO</span></a>
      ${items.map(([n, i, l]) => `<button class="rail-link" data-screen="${n}"><span aria-hidden="true">${i}</span> ${l}</button>`).join('')}
    </aside>
    <main class="main">
      <header class="topbar">
        <div class="mobile-brand"><span class="brand-mark">v.</span><b>VELO</b></div>
        <div class="crumb"><b id="crumb-title">Início</b></div>
        <div class="top-actions">
          <span class="sync"><span class="dot"></span> Dados no dispositivo</span>
          <button class="icon-btn theme-toggle" aria-label="Alternar tema" title="Alternar tema">◐</button>
        </div>
      </header>
      <div class="content" id="content"></div>
      <nav class="mobile-nav" aria-label="Navegação">
        ${items.map(([n, i, , m]) => `<button data-screen="${n}"><span aria-hidden="true">${i}</span>${m}</button>`).join('')}
      </nav>
    </main>
  </div>`)
  root.replaceChildren(shell)
  content = q(shell, '#content')
  shell.querySelectorAll<HTMLElement>('[data-screen]').forEach(b => b.addEventListener('click', () => void navigate(b.dataset.screen as ScreenName)))
  q(shell, '.theme-toggle').addEventListener('click', () => {
    const dark = !document.body.classList.contains('dark')
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light')
    applyTheme(dark)
  })
  applyTheme(localStorage.getItem(THEME_KEY) === 'dark')
}
