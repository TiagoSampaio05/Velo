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
