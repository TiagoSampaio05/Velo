import type { Screen } from '../app'
import { el } from '../dom'

/** Ecrãs do design ainda por fazer: dizem-no com clareza em vez de fingir. */
export function placeholder(title: string, text: string): () => Screen {
  return () => ({
    el: el(`<section>
      <div class="page-head"><div><p class="eyebrow">Em desenvolvimento</p><h1>${title}<span class="accent">.</span></h1><p class="muted">${text}</p></div></div>
      <div class="panel form-panel"><p class="muted">Este ecrã ainda não está feito. O fluxo Nova análise → Calibração → A analisar → Resultados já funciona.</p></div>
    </section>`),
  })
}
