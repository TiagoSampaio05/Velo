import { expect, test } from '@playwright/test'

test('abrir uma análise guardada (Início e Histórico), só com Incluir/Excluir, e a ordem do mais recente', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'Como filmar' }).getByRole('button', { name: 'Saltar' }).click()
  await page.locator('[data-screen=new]:visible').first().click()
  await page.locator('[data-ex=agach]').click()
  await page.fill('#aname', 'Atleta abrir')
  for (const kg of ['90', '95']) {
    await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
    await page.fill('#load', kg)
    await page.click('#next')
    await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
    await page.click('#ok')
    await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })
    await page.click('#save')
    await expect(page.locator('#save')).toHaveText('Guardado ✓')
    if (kg === '90') await page.click('#nextSet')
  }

  await page.locator('[data-screen=home]:visible').first().click()
  const rows = page.locator('.home-recent [data-open]')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('95,0 kg') // a mais recente primeiro
  await expect(rows.first()).toContainText(/\d{1,2} \p{L}{3,4}, \d{2}:\d{2}/u) // data PT com hora
  await rows.nth(1).click()
  await expect(page.locator('#titleBox')).toContainText('Análise guardada')
  await expect(page.locator('#testBox')).toBeHidden()
  await expect(page.locator('#save')).toBeDisabled()
  await expect(page.locator('.rep-row:not(.rep-head)')).toHaveCount(2)
  // reavaliar: excluir uma subida ativa "Atualizar análise guardada"
  await page.locator('.asc-row [data-asc]').first().click()
  await expect(page.locator('#save')).toHaveText('Atualizar análise guardada')
  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')
  await page.click('#again') // "Voltar": ao Início, de onde se veio
  await expect(page).toHaveTitle('Início · Velo')
  await expect(rows).toHaveCount(2)
  await page.locator('[data-screen=history]:visible').first().click()

  await page.click('#tabN')
  const hrows = page.locator('.row-wrap [data-open]')
  await expect(hrows).toHaveCount(2)
  await expect(hrows.first()).toContainText('95,0 kg')
  await hrows.nth(1).click()
  await expect(page.locator('#titleBox')).toContainText('90,0 kg')
  await expect(page.locator('.rep-row:not(.rep-head)')).toHaveCount(1) // a exclusão ficou guardada
  await page.click('#again')
  await expect(page).toHaveTitle('Histórico · Velo')

  // "Atualizar" não apaga os avisos: nem com o estado dos frames e o achatamento guardados, nem numa análise antiga sem eles
  const LOW = '40% dos frames com confiança baixa no seguimento', FLAT = 'Disco achatado 20%: filma mais de lado, a escala pode estar errada'
  const edit = (antiga: boolean) => page.evaluate(async ([old, issues]) => {
    const db: IDBDatabase = await new Promise(ok => { const r = indexedDB.open('velo'); r.onsuccess = () => ok(r.result) })
    const st = db.transaction('series', 'readwrite').objectStore('series')
    const all: any[] = await new Promise(ok => { const r = st.getAll(); r.onsuccess = () => ok(r.result) })
    const s = all.find(x => x.cargaKg === 95), n = s.trajetoria.t.length
    s.verificar = issues
    if (old) { delete s.trajetoria.estado; delete s.achatamento }
    else { s.trajetoria.estado = s.trajetoria.t.map((_: number, i: number) => (i < Math.round(0.4 * n) ? 'doubtful' : 'good')); s.achatamento = 0.2 }
    await new Promise(ok => { st.put(s).onsuccess = ok })
    db.close()
  }, [antiga, [LOW, FLAT]] as const)
  for (const antiga of [false, true]) {
    await edit(antiga)
    await page.locator('[data-screen=home]:visible').first().click()
    await page.locator('.home-recent [data-open]', { hasText: '95,0 kg' }).click()
    await page.locator('.asc-row [data-asc]').first().click()
    await page.click('#save')
    await expect(page.locator('#save')).toHaveText('Guardado ✓')
    await page.click('#again')
    await page.locator('[data-screen=home]:visible').first().click()
    await expect(page.locator('.home-recent [data-open]', { hasText: '95,0 kg' })).toContainText('a verificar')
    await page.locator('.home-recent [data-open]', { hasText: '95,0 kg' }).click()
    await expect(page.locator('.check-banner')).toContainText(LOW)
    await expect(page.locator('.check-banner')).toContainText(FLAT)
    await expect(page.locator('#body')).toContainText(antiga ? 'sem registo dos que tiveram confiança baixa' : /\d+ com confiança baixa ou recuperados/)
    await page.click('#again')
  }

  // recalcular: as duas passam por análises da 0.6.0 (versão 1, outros valores, fronteiras noutros índices); a exclusão mantém-se
  await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise(ok => { const r = indexedDB.open('velo'); r.onsuccess = () => ok(r.result) })
    const st = db.transaction('series', 'readwrite').objectStore('series')
    const all: any[] = await new Promise(ok => { const r = st.getAll(); r.onsuccess = () => ok(r.result) })
    for (const s of all) {
      s.versaoAlgoritmo = 1
      for (const r of [...s.reps, ...s.naoContadas]) { r.s -= 2; r.e += 2; r.mpv = 9 }
      await new Promise(ok => { st.put(s).onsuccess = ok })
    }
    db.close()
  })
  await page.locator('[data-screen=home]:visible').first().click()
  await expect(page.locator('.home-recent')).toContainText('9,00 m/s')
  await page.locator('.home-recent [data-open]', { hasText: '90,0 kg' }).click()
  await expect(page.locator('#staleNote')).toBeVisible()
  await expect(page.locator('#save')).toHaveText('Atualizar análise guardada')
  await expect(page.locator('#save')).toBeEnabled()
  await expect(page.locator('.rep-row:not(.rep-head)')).toHaveCount(1)
  await page.click('#again')
  await page.locator('[data-screen=settings]:visible').first().click()
  await expect(page.locator('#recalcInfo')).toContainText('2 análises foram feitas com uma versão anterior')
  await page.click('#recalc')
  await page.getByRole('dialog').getByRole('button', { name: 'Recalcular', exact: true }).click()
  await expect(page.locator('#recalcOk')).toHaveText('Recalculadas: 2.')
  await expect(page.locator('#recalc')).toBeDisabled()
  await page.locator('[data-screen=home]:visible').first().click()
  await expect(page.locator('.home-recent')).not.toContainText('9,00 m/s')
  await page.locator('.home-recent [data-open]', { hasText: '90,0 kg' }).click()
  await expect(page.locator('#staleNote')).toBeHidden()
  await expect(page.locator('.rep-row:not(.rep-head)')).toHaveCount(1)

  // com uma guardada aberta, analisar outro vídeo cria uma análise nova: não escreve por cima da que estava aberta
  await page.locator('[data-screen=new]:visible').first().click()
  await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
  await page.fill('#load', '100')
  await page.click('#next')
  await expect(page.locator('#ok')).toBeEnabled({ timeout: 90_000 })
  await page.click('#ok')
  await expect(page.locator('#titleBox')).toContainText('Análise concluída', { timeout: 200_000 })
  await page.click('#save')
  await expect(page.locator('#save')).toHaveText('Guardado ✓')
  await page.locator('[data-screen=home]:visible').first().click()
  await expect(rows).toHaveCount(3)
})
