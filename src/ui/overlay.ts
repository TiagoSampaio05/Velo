import { el } from './dom'

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

/**
 * Abre `content` numa janela modal (role="dialog"): fecha com Esc, com um toque fora ou com a função devolvida; o foco
 * vai para dentro, fica preso no Tab e volta ao elemento anterior ao fechar. `onClose` corre uma vez, de qualquer forma.
 */
export function openModal(content: HTMLElement, label: string, onClose?: () => void): () => void {
  const prev = document.activeElement as HTMLElement | null
  const back = el(`<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true" aria-label=""></div></div>`)
  const box = back.querySelector<HTMLElement>('.modal')!
  box.setAttribute('aria-label', label)
  box.append(content)
  let done = false
  const close = () => {
    if (done) return
    done = true
    document.removeEventListener('keydown', onKey, true)
    back.remove()
    prev?.focus?.()
    onClose?.()
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return }
    if (e.key !== 'Tab') return
    const f = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(n => !n.hasAttribute('disabled') && n.offsetParent !== null)
    if (!f.length) return
    const first = f[0]!, last = f[f.length - 1]!
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }
  back.addEventListener('pointerdown', e => { if (e.target === back) close() })
  document.addEventListener('keydown', onKey, true)
  document.body.append(back)
  ;(box.querySelector<HTMLElement>('[data-autofocus]') ?? box.querySelector<HTMLElement>(FOCUSABLE) ?? box).focus()
  return close
}
