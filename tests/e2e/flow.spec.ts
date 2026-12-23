import { networkInterfaces } from 'node:os'
import { expect, test, type Page } from '@playwright/test'
import { motionFor } from '../synthetic/render'

/**
 * Fluxo completo no navegador, com um vídeo sintético de agachamento (2 subidas de 50 cm, compressão forte):
 * Nova análise → Calibração (o disco é detetado) → análise → Resultados (números certos) → Guardar → Histórico.
 * Corre duas vezes: por localhost (contexto seguro) e pelo IP da rede em http (contexto não seguro, como o iPhone
 * a abrir http://192.168.x.x: aí não existem crypto.randomUUID, navigator.clipboard nem service worker).
 */
const PORT = Number(process.env.VELO_E2E_PORT ?? 4173)
const lanIp = Object.values(networkInterfaces()).flat().find(i => i && i.family === 'IPv4' && !i.internal)?.address

const targets = [
  { name: 'localhost (contexto seguro)', url: `http://localhost:${PORT}`, secure: true },
  { name: 'IP da rede em http (contexto não seguro)', url: lanIp ? `http://${lanIp}:${PORT}` : '', secure: false },
]

const num = (s: string) => Number(s.replace(/\s/g, '').replace(',', '.').replace(/[^\d.\-]/g, ''))

async function nav(page: Page, screen: string) {
  await page.locator(`[data-screen=${screen}]:visible`).first().click()
}

for (const t of targets) {
  test(`fluxo completo: ${t.name}`, async ({ page, context }) => {
    test.skip(!t.url, 'esta máquina não tem endereço IPv4 de rede (só loopback)')
    const errors: string[] = []
    page.on('pageerror', e => errors.push(`pageerror: ${e.message}`))
    page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`) })
    if (t.secure) await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: t.url })

    await page.goto(t.url)
    // garante que o teste corre mesmo no contexto que diz correr
    expect(await page.evaluate(() => window.isSecureContext), 'isSecureContext').toBe(t.secure)
    if (!t.secure) expect(await page.evaluate(() => typeof crypto.randomUUID), 'crypto.randomUUID em http').toBe('undefined')

    // primeira utilização: o guia aparece e fecha
    const guide = page.getByRole('dialog', { name: 'Como filmar' })
    await expect(guide).toBeVisible()
    await expect(guide).toContainText('Telemóvel parado, de lado')
    await guide.getByRole('button', { name: 'Saltar' }).click()
    await expect(guide).toBeHidden()

    // Nova análise
    await nav(page, 'new')
    await page.locator('[data-ex=agach]').click()
    await page.fill('#aname', 'Atleta E2E')
    await page.fill('#load', '100')
    await page.setInputFiles('#file', process.env.VELO_E2E_VIDEO!)
    await expect(page.locator('#next')).toBeEnabled()
    await expect(page.locator('#upsub')).toContainText('fps')
    await page.click('#next')

    // Calibração: o disco é detetado sozinho
    // (falha logo se aparecer um erro em vez de esperar pelo limite: o aviso de erro ou a mensagem do formulário)
    const ok = page.locator('#ok'), problem = page.locator('.error-toast, #formError:not(.hidden)')
    await expect(ok.or(problem).first()).toBeVisible({ timeout: 90_000 })
    await expect(problem, 'erro ao continuar para a calibração').toHaveCount(0)
    await expect(ok).toBeEnabled({ timeout: 90_000 })
    await expect(page.locator('#tpSub')).toContainText('px')
    await page.click('#ok')

    // Resultados
    await expect(page.locator('.metric-grid')).toBeVisible({ timeout: 200_000 })
    await expect(page.locator('.check-banner'), 'análise normal não fica "a verificar"').toHaveCount(0)
    const rows = page.locator('.rep-row:not(.rep-head)')
    await expect(rows).toHaveCount(2)
    const note = (await page.locator('.note').textContent())!
    console.log(`[e2e ${t.secure ? 'seguro' : 'http'}] ${note.match(/Análise em[^)]*\)/)?.[0]}`)
    expect(note).toContain('Análise em')
    const exp = motionFor('agach').expected
    for (let i = 0; i < 2; i++) {
      const c = await rows.nth(i).locator('span').allTextContents() // VM, VMP, pico, desloc. (cm), descida (cm), força, potência média, potência pico
      const [vm, , pico, desl, desc] = c.map(num) as [number, number, number, number, number]
      console.log(`[e2e ${t.secure ? 'seguro' : 'http'}] rep ${i + 1}: VM ${vm} pico ${pico} desloc. ${desl} cm`)
      expect(Math.abs(vm - exp[i]!.vm) / exp[i]!.vm, `VM rep ${i + 1}`).toBeLessThan(0.05)
      expect(Math.abs(pico - exp[i]!.peak) / exp[i]!.peak, `pico rep ${i + 1}`).toBeLessThan(0.05)
      expect(Math.abs(desl - exp[i]!.disp * 100), `deslocamento rep ${i + 1}`).toBeLessThan(2)
      expect(Math.abs(desc - exp[i]!.disp * 100), `descida rep ${i + 1}`).toBeLessThan(2) // o sintético desce o mesmo que sobe
    }

    // Tocar numa métrica explica-a
    await page.locator('[data-metric=vmp]').first().click()
    await expect(page.getByRole('dialog')).toContainText('VMP')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()

    // Guardar e ver no Histórico
    await page.click('#save')
    await expect(page.locator('#save')).toHaveText('Guardado ✓')
    await nav(page, 'history')
    await expect(page.locator('h1')).toContainText('Histórico')
    const group = page.locator('.history-group').first()
    await expect(group).toContainText('Atleta E2E')
    await expect(group).toContainText('Agachamento')
    await expect(group).toContainText('100,0 kg')
    await expect(page.locator('#lv circle')).toHaveCount(1)

    // Copiar CSV: com clipboard copia; sem ele (http) mostra o texto para copiar à mão; nunca falha em silêncio
    await page.click('#csv')
    if (t.secure) {
      await expect(page.locator('#csv')).toHaveText('Copiado ✓')
      expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('atleta;data;exercicio;carga_kg')
    } else {
      await expect(page.locator('#csv')).toHaveText(/Copiado ✓|Copiar CSV/)
      await expect(page.locator('.error-toast')).toHaveCount(0)
    }

    // os dados sobrevivem a recarregar
    await page.reload()
    await nav(page, 'history')
    await expect(page.locator('.history-group').first()).toContainText('Atleta E2E')

    expect(errors, 'erros na consola/página').toEqual([])
  })
}
