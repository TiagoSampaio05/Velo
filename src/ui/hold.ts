/**
 * Botão que repete ao manter premido: cada toque dá 1 passo (por mais rápidos que sejam); mantido premido, começa aos 400 ms e
 * acelera até `maxPerSecond` passos por segundo; pára ao largar, ao sair do botão ou se o toque for cancelado.
 */
export function holdRepeat(btn: HTMLElement, step: () => void, maxPerSecond = 15, firstDelayMs = 400): void {
  let timer = 0, n = 0
  const stop = () => { clearTimeout(timer); timer = 0 }
  const tick = () => {
    step(); n++
    // de 4 para maxPerSecond passos por segundo ao longo de ~10 passos
    const rate = Math.min(maxPerSecond, 4 + n * ((maxPerSecond - 4) / 10))
    timer = window.setTimeout(tick, 1000 / rate)
  }
  btn.addEventListener('pointerdown', e => {
    if (e.button > 0) return
    e.preventDefault() // sem seleção nem menu ao manter premido
    stop(); n = 0
    step()
    timer = window.setTimeout(tick, firstDelayMs)
  })
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel'] as const) btn.addEventListener(ev, stop)
  btn.addEventListener('contextmenu', e => e.preventDefault())
  // teclado (Enter/Espaço): o click sem ponteiro (detail 0) dá um passo
  btn.addEventListener('click', e => { if (e.detail === 0) step() })
}
