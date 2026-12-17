import type { Screen } from '../app'
import { el, q } from '../dom'
import { showGuide } from '../guide'

/** "Mais" (Definições): por agora o guia de filmagem; as definições de medição ainda estão por fazer. */
export function more(): Screen {
  const root = el(`<section>
    <div class="page-head"><div><p class="eyebrow">Ajuda</p><h1>Mais<span class="accent">.</span></h1><p class="muted">Como filmar para os números fazerem sentido.</p></div></div>
    <div class="panel form-panel"><div class="chart-heading"><div><span class="eyebrow">Guia</span><h3>Como filmar</h3></div></div>
      <p class="muted">Quatro ecrãs curtos: telemóvel parado e de lado, disco inteiro no quadro, 60 fps e câmara lenta, e um vídeo por série.</p>
      <button class="btn primary" id="guide">Ver o guia</button></div>
    <div class="panel form-panel"><p class="muted">As definições de medição ainda não estão feitas (em desenvolvimento).</p></div>
    <p class="muted version">Velo v${__APP_VERSION__}</p>
  </section>`)
  q(root, '#guide').addEventListener('click', showGuide)
  return { el: root }
}
