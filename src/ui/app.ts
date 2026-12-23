import { flushPending } from './pending'
import { flow } from './state'
import { el, q } from './dom'
import { getPref, setPref } from './prefs'

export type ScreenName = 'home' | 'new' | 'calibration' | 'processing' | 'results' | 'sprint' | 'history' | 'settings'
export interface Screen { el: HTMLElement; destroy?: () => void; /** Pergunta antes de sair do ecrã (false = ficar). */ beforeLeave?: () => Promise<boolean> }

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

/** Ecrãs com separador próprio: os outros (calibração, análise, resultados) têm a seta de voltar no topo. */
const TABS: ScreenName[] = ['home', 'new', 'history', 'settings', 'sprint']
let navSeq = 0
let curName: ScreenName | null = null
let lastTab: ScreenName = 'home'
let current: Screen | null = null
let content: HTMLElement

const THEME_KEY = 'velo.theme'
function applyTheme(dark: boolean) {
  document.body.classList.toggle('dark', dark)
  // o tema escolhido na app manda: todas as meta theme-color passam a valer sempre (sem o media)
  document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.removeAttribute('media'); m.setAttribute('content', dark ? '#141914' : '#f4f5f1') })
}

/** Mostra um ecrã, destruindo o anterior (para cancelar trabalho em curso). */
export async function navigate(name: ScreenName, opts: { pop?: boolean } = {}): Promise<boolean> {
  if (current?.beforeLeave && !(await current.beforeLeave())) return false
  current?.destroy?.()
  current = null
  const build = builders[name]
  if (!build) return true
  await flushPending() // um apagamento com "Desfazer" em curso conclui-se antes de outro ecrã ler os dados
  const my = ++navSeq, first = curName === null
  const s = await build()
  if (my !== navSeq) { s.destroy?.(); return true } // o ecrã redirecionou para outro (ex.: sem vídeo, volta à Nova análise)
  // histórico do browser: sem a barra do Safari o gesto de voltar do iOS leva ao ecrã anterior da app
  if (opts.pop || curName === null || curName === name) history.replaceState({ screen: name }, '')
  else history.pushState({ screen: name }, '')
  curName = name
  document.body.dataset.at = name // para o aviso de atualização (update.ts)
  document.body.classList.toggle('has-back', !TABS.includes(name))
  current = s
  s.el.classList.add('screen', 'active')
  content.replaceChildren(s.el)
  q(document.body, '#crumb-title').textContent = TITLES[name]
  document.title = `${TITLES[name]} · Velo`
  // uma análise guardada aberta mantém realçado o separador de onde se veio (Início ou Histórico), não "Analisar"
  if (TABS.includes(name)) lastTab = NAV[name]
  const tab = name === 'results' && flow.saved ? lastTab : NAV[name]
  document.querySelectorAll<HTMLElement>('[data-screen]').forEach(b => {
    const on = b.dataset.screen === tab
    b.classList.toggle('active', on)
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current')
  })
  window.scrollTo({ top: 0 })
  // o leitor de ecrã anuncia o ecrã novo; ao abrir a app não, para não tirar o foco ao guia
  const h1 = s.el.querySelector<HTMLElement>('h1')
  if (h1 && !first) { h1.tabIndex = -1; h1.focus({ preventScroll: true }) }
  return true
}

/** Constrói a estrutura fixa (menu lateral, barra de topo, navegação móvel) e liga a navegação. */
export function mountShell(root: HTMLElement) {
  // ícone do menu lateral, nome, texto e ícone da barra móvel. Só símbolos de texto: o emoji ⚙ sai a cores no iPhone,
  // por isso "Mais" usa ⋯ (sem versão emoji) e a roda dentada leva U+FE0E a pedir a versão de texto.
  const items: Array<[ScreenName, string, string, string, string]> = [
    ['home', '⌂', 'Início', 'Início', '⌂'], ['new', '＋', 'Nova análise', 'Analisar', '＋'], // o separador do Sprint volta quando houver sprint (adiado)
    
    ['history', '◷', 'Histórico', 'Histórico', '◷'], ['settings', '⚙\uFE0E', 'Definições', 'Mais', '⋯'],
  ]
  const shell = el(`<div class="app-shell">
    <aside class="rail">
      <a class="brand" href="./" aria-label="Velo início"><span class="brand-mark">v.</span><span>VELO</span></a>
      ${items.map(([n, i, l]) => `<button class="rail-link" data-screen="${n}"><span aria-hidden="true">${i}</span> ${l}</button>`).join('')}
    </aside>
    <main class="main">
      <header class="topbar">
        <button class="back-btn" id="backBtn" aria-label="Voltar">‹</button>
        <div class="mobile-brand"><span class="brand-mark">v.</span><b>VELO</b></div>
        <div class="crumb"><b id="crumb-title">Início</b></div>
        <div class="top-actions">
          <span class="sync"><span class="dot"></span> Dados no dispositivo</span>
          <button class="icon-btn theme-toggle" aria-label="Alternar tema" title="Alternar tema">◐</button>
        </div>
      </header>
      <div class="content" id="content"></div>
      <nav class="mobile-nav" aria-label="Navegação">
        ${items.map(([n, , , m, mi]) => `<button data-screen="${n}"><span aria-hidden="true">${mi}</span>${m}</button>`).join('')}
      </nav>
    </main>
  </div>`)
  root.replaceChildren(shell)
  content = q(shell, '#content')
  shell.querySelectorAll<HTMLElement>('[data-screen]').forEach(b => b.addEventListener('click', () => void navigate(b.dataset.screen as ScreenName)))
  q(shell, '.theme-toggle').addEventListener('click', () => {
    const dark = !document.body.classList.contains('dark')
    setPref(THEME_KEY, dark ? 'dark' : 'light')
    applyTheme(dark)
  })
  // sem escolha guardada segue o tema do sistema, também se ele mudar com a app aberta
  const system = matchMedia('(prefers-color-scheme: dark)')
  const pick = () => { const t = getPref(THEME_KEY); applyTheme(t ? t === 'dark' : system.matches) }
  pick()
  system.addEventListener('change', pick)
  q(shell, '#backBtn').addEventListener('click', () => history.back())
  // gesto de voltar do iOS e botão do Android: o ecrã anterior da app, nunca para fora; se o ecrã não deixar sair (análise por
  // guardar, análise em curso), fica onde está
  window.addEventListener('popstate', e => {
    let target = ((e.state as { screen?: ScreenName } | null)?.screen ?? 'home') as ScreenName
    if (target === 'processing') target = 'calibration'
    void navigate(target, { pop: true }).then(ok => { if (!ok) history.pushState({ screen: curName }, '') })
  })
}
