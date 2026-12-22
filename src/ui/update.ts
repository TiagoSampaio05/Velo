import { registerSW } from 'virtual:pwa-register'
import { flushPending } from './pending'
import { el, q } from './dom'

/** Ecrãs onde recarregar não perde nada: nos outros pode haver uma análise em curso ou por guardar. A mesma lista está no CSS da `.update-bar`. */
const idle = () => ['home', 'history', 'settings'].includes(document.body.dataset.at ?? '')

/**
 * Atualização da app: a versão nova fica instalada à espera e só entra com um toque em "Atualizar" ou quando a app se abre de novo.
 * Se entrasse sozinha, apagava da cache os ficheiros da versão aberta (o worker do seguimento incluído) e a análise seguinte dava 404.
 */
export function installUpdates(root: HTMLElement) {
  const bar = el('<div class="update-bar hidden" role="status"><span>Nova versão disponível</span><button class="text-btn" id="updateApp">Atualizar</button></div>')
  q(root, '#content').before(bar)
  let asked = false, replaced = false
  const activate = registerSW({
    onNeedRefresh: () => bar.classList.remove('hidden'),
    onNeedReload: () => {}, // decide-se em baixo: o workbox não avisa numa página aberta antes de haver service worker (a primeira visita)
  })
  const sw = 'serviceWorker' in navigator ? navigator.serviceWorker : null // não existe em http pela rede local
  let first = !sw?.controller
  sw?.addEventListener('controllerchange', () => {
    if (first) { first = false; return } // o primeiro service worker desta página, não uma atualização
    // a versão nova tomou conta: por este toque, ou por um toque noutro separador (aí nunca se recarrega a meio de uma análise)
    if (asked || idle()) location.reload(); else replaced = true
  })
  q(bar, '#updateApp').addEventListener('click', async () => {
    asked = true
    await flushPending() // um apagamento ainda com "Desfazer" conclui-se antes de recarregar
    if (replaced) location.reload()
    else void activate()
  })
}
