import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'
import { expect, test } from './support/qa.js'
import { createAccount, createBudget, createExpense, findAsset, recordTrade } from './support/ledger.js'
import { signUp } from './support/session.js'

async function workbook(page: Page, sheet: string) {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.getByRole('button', { name: 'Exportar a Excel' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/\.xlsx$/)
  const files = unzipSync(await readFile(await download.path()))
  expect(strFromU8(files['xl/workbook.xml'])).toContain(sheet)
  const xml = strFromU8(files['xl/worksheets/sheet1.xml'])
  expect(xml).not.toMatch(/<f[ >]/)
  return xml + (files['xl/sharedStrings.xml'] ? strFromU8(files['xl/sharedStrings.xml']) : '')
}

test('overview reconciles both portfolios and the chart never hides older trades', async ({ page }) => {
  const api = page.request
  await signUp(api)
  const broker = await createAccount(api, { type: 'investment', name: 'IBKR' })
  const voo = await findAsset(api, 'VOO')
  const btc = await findAsset(api, 'BTC/USD')
  await recordTrade(api, 'buy', {
    account_id: broker.id,
    asset_id: voo.id,
    units: '2',
    unit_price: '100',
    commission: '1',
    date: '2026-01-02',
  })
  await recordTrade(api, 'buy', { account_id: broker.id, asset_id: btc.id, units: '0.01', unit_price: '10000' })
  await page.goto('/investments/dashboard')
  for (const [name, max] of [
    ['1D', '1'],
    ['1W', '6'],
  ]) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect(page.getByRole('slider')).toHaveAttribute('max', max)
  }
  const summary = await workbook(page, 'Evolución')
  for (const value of [999, 699, 300]) expect(summary).toContain(`<v>${value}</v>`)
  await page.goto('/investments/dashboard?range=1D&tab=activos')
  const assets = page.getByRole('tab', { name: 'Activos', selected: true })
  await assets.press('ArrowRight')
  const statistics = page.getByRole('tab', { name: 'Estadísticas', selected: true })
  await expect(statistics).toBeFocused()
  await statistics.press('ArrowRight')
  const panel = page.getByRole('tabpanel')
  await expect(panel).toContainText('VOO')
  await expect(panel).not.toContainText('BTC')
  expect(await workbook(page, 'Transacciones')).toContain('2026-01-02')
  await page.getByRole('tab', { selected: true }).press('End')
  await expect(panel).toContainText('Registrar dividendo')
  await page.getByRole('tab', { selected: true }).press('Home')
  if (page.viewportSize()!.width < 768) await page.getByRole('button', { name: 'Detalles de VOO' }).click()
  await page.getByRole('link', { name: 'Registrar dividendo de VOO' }).click()
  await expect(page.locator('[name="asset_id"]')).toHaveValue(String(voo.id))
  await expect(page.locator('[name="account_id"]')).toHaveValue(String(broker.id))
  await page.locator('[name="amount"]').fill('1.23')
  await page.getByRole('button', { name: 'Registrar dividendo', exact: true }).click()
  await expect(page.getByRole('tab', { selected: true })).toHaveText('Eventos')
  await expect(panel).toContainText('VOO')
  expect(await workbook(page, 'Transacciones')).toContain('<v>1.23</v>')
  await page.goto('/investments/transactions/buy')
  for (const field of ['account_id', 'asset_query', 'units', 'unit_price', 'commission', 'date']) {
    await expect(page.locator('[name="' + field + '"]')).toHaveAttribute('id', /.+/)
  }
  await page.goto('/investments/crypto')
  expect(await workbook(page, 'Posiciones')).toContain('BTC/USD')
  await page.goto('/investments/performance')
  await workbook(page, 'Cuentas al cierre')
})

test('income prefers spending and the exported reports keep amounts numeric and descriptions literal', async ({
  page,
}) => {
  const api = page.request
  await signUp(api)
  await createAccount(api, { type: 'savings', name: 'Caja de Ahorros' })
  const bank = await createAccount(api, { name: 'Banco General' })
  await createExpense(api, { account_id: bank.id, amount: '12.34', description: '=2+2' })
  const month = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Panama' }).format(new Date()).slice(0, 7)
  await createBudget(api, { month })
  await page.goto('/incomes/create')
  await expect(page.getByLabel('Cuenta', { exact: true })).toHaveValue(String(bank.id))
  await page.goto('/movements?type=expense')
  const movements = await workbook(page, 'Filtros')
  expect(movements).toContain('=2+2')
  expect(movements).toContain('<v>-12.34</v>')
  await page.goto(`/accounts/${bank.id}/statement`)
  expect(await workbook(page, 'Estado de cuenta')).toContain('<v>987.66</v>')
  await page.goto('/budgets')
  expect(await workbook(page, 'Presupuestos')).toContain('<v>12.34</v>')
  await page.goto('/savings/projection')
  await workbook(page, 'Escenarios')
  await page.goto('/dashboard')
  await workbook(page, 'Patrimonio')
})
