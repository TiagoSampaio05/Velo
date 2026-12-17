import { backupFileName, exportBackup, importBackup, parseBackup, previewImport, type ImportReport } from '../../storage/backup'
import type { Screen } from '../app'
import { db } from '../db'
import { el, q } from '../dom'
import { showGuide } from '../guide'
import { confirmDialog } from '../overlay'

const NOMES = { athletes: 'atletas', sessions: 'sessões', series: 'análises', sprints: 'sprints', drops: 'testes de queda' } as const
const resumo = (r: ImportReport, campo: 'novos' | 'substituidos') =>
  (Object.keys(NOMES) as Array<keyof typeof NOMES>).filter(k => r[k][campo] > 0).map(k => `${r[k][campo]} ${NOMES[k]}`).join(', ') || 'nada'

/** "Mais" (Definições): guia, cópia de segurança e, por fazer, as definições de medição. */
export function more(): Screen {
  const root = el(`<section>
    <div class="page-head"><div><p class="eyebrow">Definições</p><h1>Mais<span class="accent">.</span></h1><p class="muted">Ajuda e dados guardados neste dispositivo.</p></div></div>
    <div class="panel form-panel"><div class="chart-heading"><div><span class="eyebrow">Guia</span><h3>Como filmar</h3></div></div>
      <p class="muted">Quatro ecrãs curtos: telemóvel parado e de lado, disco inteiro no quadro, 60 fps e câmara lenta, e um vídeo por série.</p>
      <button class="btn primary" id="guide">Ver o guia</button></div>
    <div class="panel form-panel"><div class="chart-heading"><div><span class="eyebrow">Dados</span><h3>Cópia de segurança</h3></div></div>
      <p class="muted">Os dados só existem neste dispositivo: se o Safari os apagar ou perderes o telemóvel, perdem-se. Guarda uma cópia de vez em quando (ficheiro JSON com atletas, análises e testes de queda; os vídeos não entram). Para restaurar noutro telemóvel, escolhe o ficheiro aqui.</p>
      <div class="side-actions"><button class="btn primary" id="export">Guardar cópia</button><button class="btn secondary" id="import">Restaurar cópia…</button></div>
      <input id="importFile" type="file" accept="application/json,.json" class="hidden">
      <p class="muted small-copy hidden" id="bkOk" role="status"></p><p class="field-error hidden" id="bkErr" role="alert"></p></div>
    <p class="muted version">Velo v${__APP_VERSION__}</p>
  </section>`)
  q(root, '#guide').addEventListener('click', showGuide)
  const ok = q(root, '#bkOk'), err = q(root, '#bkErr')
  const say = (m: string, bad = false) => { ok.classList.toggle('hidden', bad); err.classList.toggle('hidden', !bad); (bad ? err : ok).textContent = m }

  q(root, '#export').addEventListener('click', async () => {
    try {
      const b = await exportBackup(await db(), __APP_VERSION__)
      const blob = new Blob([JSON.stringify(b)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob); a.download = backupFileName()
      document.body.append(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
      say(`Cópia guardada (${a.download}): ${b.dados.athletes.length} atletas, ${b.dados.series.length} análises, ${b.dados.drops.length} testes de queda.`)
    } catch (e) { say(`Não consegui guardar a cópia: ${e instanceof Error ? e.message : e}`, true) }
  })

  const file = q<HTMLInputElement>(root, '#importFile')
  q(root, '#import').addEventListener('click', () => file.click())
  file.addEventListener('change', async () => {
    const f = file.files?.[0]
    file.value = ''
    if (!f) return
    try {
      const b = parseBackup(await f.text())
      const repo = await db()
      const r = await previewImport(repo, b)
      const sim = await confirmDialog('Restaurar esta cópia?',
        `<p>Cópia de ${b.exportadoEm ? b.exportadoEm.slice(0, 10) : 'data desconhecida'}.</p><p>Vai acrescentar: <b>${resumo(r, 'novos')}</b>.</p><p>Vai substituir (mesmo id): <b>${resumo(r, 'substituidos')}</b>.</p><p class="muted">Não apaga nada do que já tens.</p>`, 'Restaurar')
      if (!sim) return
      await importBackup(repo, b)
      say(`Cópia restaurada: acrescentei ${resumo(r, 'novos')}; substituí ${resumo(r, 'substituidos')}.`)
    } catch (e) { say(e instanceof Error ? e.message : String(e), true) }
  })
  return { el: root }
}
