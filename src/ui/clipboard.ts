/**
 * Copia texto para a área de transferência. `navigator.clipboard` só existe em contextos seguros (HTTPS ou localhost),
 * por isso cai em `execCommand('copy')` com um textarea escondido. Devolve false se nenhum dos dois funcionar.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true }
  } catch { /* cai no plano B */ }
  const ta = document.createElement('textarea')
  ta.value = text
  ta.setAttribute('readonly', '')
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'
  document.body.append(ta)
  ta.select()
  ta.setSelectionRange(0, text.length)
  try { return document.execCommand('copy') } catch { return false } finally { ta.remove() }
}
