/** Escapa texto para o inserir em HTML. */
export const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** Cria um elemento a partir de HTML (um só nó raiz). */
export function el<T extends HTMLElement = HTMLElement>(html: string): T {
  const t = document.createElement('template')
  t.innerHTML = html.trim()
  return t.content.firstElementChild as T
}

/** querySelector que falha alto se o elemento não existir. */
export function q<T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string): T {
  const e = root.querySelector<T>(sel)
  if (!e) throw new Error(`Elemento em falta: ${sel}`)
  return e
}

/**
 * Erro de validação junto ao campo: mensagem por baixo, `aria-invalid` e `aria-describedby`, e o foco (com scroll) no campo.
 * Sai sozinho quando se mexe no campo. `null` limpa.
 */
export function fieldError(field: HTMLElement, message: string | null): void {
  const id = `${field.id}-err`
  field.parentElement?.closest('.field, .panel, .modal-body, section')?.querySelector(`#${id}`)?.remove()
  field.removeAttribute('aria-invalid')
  const rest = (field.getAttribute('aria-describedby') ?? '').split(' ').filter(x => x && x !== id)
  if (message === null) { if (rest.length) field.setAttribute('aria-describedby', rest.join(' ')); else field.removeAttribute('aria-describedby'); return }
  const p = el(`<p class="field-error" role="alert" id="${id}"></p>`)
  p.textContent = message
  ;(field.closest('.input-unit, .select-wrap, .inline-add') ?? field).after(p)
  field.setAttribute('aria-invalid', 'true')
  field.setAttribute('aria-describedby', [...rest, id].join(' '))
  field.focus({ preventScroll: true })
  field.scrollIntoView({ block: 'center' })
  for (const ev of ['input', 'change']) field.addEventListener(ev, () => fieldError(field, null), { once: true })
}

/**
 * Torna `e` (role="slider") utilizável com o teclado: setas = `step`, Page Up/Down = 1 s, Home/End = limites. `done` corre ao largar a
 * tecla. Devolve a função que atualiza os valores para o leitor de ecrã.
 */
export function keySlider(e: HTMLElement, o: { step: number; get: () => number; range: () => [number, number]; set: (v: number) => void; text: (v: number) => string; done?: () => void }): () => void {
  e.tabIndex = 0
  let moved = false
  const sync = () => {
    const [lo, hi] = o.range(), v = o.get()
    for (const [k, x] of [['min', lo], ['max', hi], ['now', v]] as const) e.setAttribute(`aria-value${k}`, x.toFixed(2))
    e.setAttribute('aria-valuetext', o.text(v))
  }
  e.addEventListener('keydown', ev => {
    const [lo, hi] = o.range(), v = o.get()
    const to = { ArrowRight: v + o.step, ArrowUp: v + o.step, ArrowLeft: v - o.step, ArrowDown: v - o.step, PageUp: v + 1, PageDown: v - 1, Home: lo, End: hi }[ev.key]
    if (to === undefined) return
    ev.preventDefault()
    moved = true
    o.set(Math.max(lo, Math.min(hi, to)))
    sync()
  })
  e.addEventListener('keyup', () => { if (moved) { moved = false; o.done?.() } })
  sync()
  return sync
}
