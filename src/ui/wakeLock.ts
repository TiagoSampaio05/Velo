/** Ecrã sempre ligado durante a análise (Screen Wake Lock, Safari 16.4+). Sem suporte, ou se o pedido falhar, nada muda. */
let sentinel: WakeLockSentinel | null = null
let wanted = false

const request = async () => {
  try { if ('wakeLock' in navigator && !sentinel) { sentinel = await navigator.wakeLock.request('screen'); sentinel.addEventListener('release', () => { sentinel = null }) } } catch { sentinel = null }
}
// em segundo plano o browser liberta o bloqueio sozinho; ao voltar, se ainda é preciso, pede outra vez
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (wanted && document.visibilityState === 'visible') void request() })

export const keepAwake = () => { wanted = true; void request() }
export const letSleep = () => { wanted = false; const s = sentinel; sentinel = null; void s?.release().catch(() => undefined) }
