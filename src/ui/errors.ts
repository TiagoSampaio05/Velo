import { el, esc } from './dom'

/** Ruído do navegador que não é um erro da app. */
const IGNORED = /ResizeObserver loop/i

/** Mostra um erro no ecrã (aviso fixo, com botão para fechar) em vez de falhar em silêncio. */
export function reportError(e: unknown, context = 'Algo correu mal'): void {
  const msg = e instanceof Error ? e.message : String(e)
  if (IGNORED.test(msg)) return
  console.error(context, e)
  document.querySelector('.error-toast')?.remove()
  const t = el(`<div class="error-toast" role="alert"><div><b>${esc(context)}</b><p>${esc(msg)}</p></div><button class="text-btn" aria-label="Fechar">Fechar</button></div>`)
  t.querySelector('button')!.addEventListener('click', () => t.remove())
  document.body.append(t)
}

/** Erros que escapam de um botão (síncronos ou promessas rejeitadas) aparecem no ecrã. */
export function installErrorReporting(): void {
  window.addEventListener('error', ev => reportError(ev.error ?? ev.message))
  window.addEventListener('unhandledrejection', ev => reportError(ev.reason))
}
