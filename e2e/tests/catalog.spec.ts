import { expect, test } from './support/qa.js'
import { createAccount, createExpense, findAsset, recordTrade } from './support/ledger.js'
import { signUp } from './support/session.js'

test('broker and crypto portfolios reconcile and retain their filters', async ({ page }) => {
  const api = page.request
  await signUp(api)
  const broker = await createAccount(api, { type: 'investment', name: 'IBKR', opening_balance: '3000.00' })
  const wallet = await createAccount(api, { type: 'investment', name: 'Lulubit', opening_balance: '2000.00' })
  for (const [symbol, units, unit_price, commission] of [
    ['VOO', '0.964', '500', '0.29'],
    ['NVDA', '5', '200', '0.25'],
    ['GOOG', '1', '330', '0.25'],
    ['BTC/USD', '0.01', '60000', '0'],
    ['ETH/USD', '0.1', '2000', '0'],
  ]) {
    const asset = await findAsset(api, symbol)
    await recordTrade(api, 'buy', {
      account_id: symbol.includes('/') ? wallet.id : broker.id,
      asset_id: asset.id,
      units,
      unit_price,
      commission,
    })
  }
  await page.goto('/investments/positions')
  await expect(page).toHaveURL(/securities\?tab=activos/)
  const rows = page.getByRole('region', { name: 'Posiciones', exact: true })
  await expect(rows.getByRole('listitem')).toHaveCount(3)
  await expect(rows).not.toContainText('ETH/USD')
  if (page.viewportSize()!.width < 768) await page.getByRole('button', { name: 'Detalles de NVDA' }).click()
  await page.getByText('Lotes de compra · NVDA').click()
  await expect(rows.getByRole('listitem').filter({hasText:'NVDA'}).getByText(/Variación desde la compra/)).toContainText('0.25')
  await expect(page.getByText('$1,812.79', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '6M', exact: true }).click()
  await page.getByRole('tab', { name: 'Estadísticas' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: '6M', pressed: true })).toBeVisible()
  await expect(page.getByText('Riesgo de concentración')).toBeVisible()
  await page.goto('/investments/crypto')
  await expect(rows.getByRole('listitem')).toHaveCount(2)
  await expect(rows).not.toContainText('NVDA')
  await expect(page.getByRole('tab', { name: 'Eventos' })).toHaveCount(0)
  await expect(page.getByRole('img', { name: /Evolución diaria/ })).toBeVisible()
})

test('an empty offline search allows a private purchase', async ({ page }) => {
  await signUp(page.request)
  await createAccount(page.request, { type: 'investment' })
  await page.goto('/investments/transactions/buy?kind=securities')
  await page.getByRole('combobox', { name: 'Activo' }).fill('PLTR')
  await page.getByRole('button', { name: 'Buscar', exact: true }).click()
  await expect(page.getByText(/Este catálogo tiene pocos/)).toBeVisible()
  await page.getByText(/Agregar «PLTR»/).click()
  await page.getByLabel('Nombre del Activo').fill('Palantir')
  await page.getByRole('button', { name: 'Guardar Activo' }).click()
  await expect(page.getByRole('button',{name:'Cambiar el Activo PLTR'})).toBeVisible()
  await page.getByLabel('Unidades').fill('2')
  await page.getByLabel('Precio por unidad').fill('20')
  await page.getByRole('main').getByRole('button', { name: 'Registrar compra', exact: true }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'PLTR' })).toContainText('$40.00', {timeout:15000})
})

test('historical expenses are reported without reducing opening cash twice', async ({ page }) => {
  await signUp(page.request)
  const bank = await createAccount(page.request, { opening_date: '2026-12-01', opening_balance: '500.00' })
  const expense = await createExpense(page.request, { account_id: bank.id, amount: '32.00', date: '2026-11-30' })
  const panel = await (await page.request.get('/api/dashboard')).json()
  expect(panel.available).toBe('500.00')
  await page.goto('/dashboard')
  await page.getByLabel('Mes del informe').fill('2026-11')
  await expect(page.getByText('Gastos del mes').locator('../..')).toContainText('$32.00')
  await page.goto('/expenses/' + expense.id + '/delete')
  await expect(page.getByText(/El saldo de la cuenta no cambiará/)).toBeVisible()
})
