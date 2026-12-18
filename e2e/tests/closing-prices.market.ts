import type { Page } from '@playwright/test'
import { createAccount, createExpense, createIncome } from './support/ledger.js'
import { expect, test } from './support/qa.js'
import { PASSWORD, signUp } from './support/session.js'

const dayAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)
const cents = (amount: string) => BigInt(amount.replace('.', ''))

const purchases = [
  { symbol: 'NVDA', market: 'XNGS', units: '1', price: '100' },
  { symbol: 'GOOG', market: 'XNGS', units: '1', price: '100' },
  { symbol: 'ETH/USD', market: 'Binance', units: '0.05', price: '2000' },
  { symbol: 'BTC/USD', market: 'Binance', units: '0.0025', price: '40000' },
]

async function buy(page: Page, { symbol, market, units, price }: typeof purchases[number]) {
  await page.goto('/investments/transactions/buy')
  const lookup = page.waitForResponse('**/api/investments/assets/search?*')
  await page.getByRole('combobox', { name: 'Activo' }).fill(symbol)
  await page.getByRole('button', { name: 'Buscar', exact: true }).click()
  expect((await (await lookup).json()).provider_available, 'The provider must answer the search').toBe(true)
  await page.getByRole('option').filter({ hasText: symbol }).filter({ hasText: market })
    .filter({ hasText: 'Twelve Data' }).first().click()
  await page.getByLabel('Unidades').fill(units)
  await page.getByLabel('Precio por unidad').fill(price)
  // A purchase made today can be newer than the last completed daily close.
  await page.getByLabel('Fecha', { exact: true }).fill(dayAgo(14))
  await page.getByRole('main').getByRole('button', { name: 'Registrar compra', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Compraste' })).toBeVisible()
  const row = page.getByRole('listitem').filter({ hasText: symbol })
  await expect(row.getByText(/Cierre de Twelve Data/)).toBeVisible({ timeout: 20_000 })
  await expect(row.getByText('Consultando…')).toHaveCount(0)
}

test('real USD closes reconcile with both broker cash and net worth', async ({ page }) => {
  const api = page.request
  const email = await signUp(api)
  try {
    const wallet = await createAccount(api, { opening_balance: '250.00', opening_date: dayAgo(15) })
    await createAccount(api, { name: 'Bróker', type: 'investment', opening_date: dayAgo(15) })
    await createIncome(api, { account_id: wallet.id, amount: '1000.00' })
    await createExpense(api, { account_id: wallet.id, amount: '337.55' })
    for (const purchase of purchases) await buy(page, purchase)

    const { results } = await (await api.get('/api/investments/positions')).json()
    expect(results).toHaveLength(purchases.length)
    let positions = 0n
    for (const { symbol, market, units } of purchases) {
      const position = results.find((item: { asset: { symbol: string } }) => item.asset.symbol === symbol)
      expect(position.asset).toMatchObject({ provider: 'twelvedata', currency: 'USD', market })
      const close = position.market_close
      expect(position.day_change).toMatch(/^-?\d+\.\d{2}$/)
      expect(close.provider).toBe('twelvedata')
      expect(close.date >= dayAgo(7), 'Expected a recent trading session').toBe(true)
      if (symbol.endsWith('/USD')) expect(close.date < dayAgo(0)).toBe(true)
      else {
        const ny = new Intl.DateTimeFormat('sv-SE', {
          timeZone: 'America/New_York', dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23',
        }).format(new Date())
        expect(`${close.date} 16:30` <= ny, 'The US session has not closed yet').toBe(true)
      }
      expect(position.price).toMatchObject({ source: 'provider', estimated: false, value: close.price, date: close.date })
      // Independent multiplication of the requested units and the server's eight-place quote.
      const numerator = BigInt(units.replace('.', '')) * BigInt(close.price.replace('.', ''))
      const divisor = 10n ** BigInt(6 + (units.split('.')[1]?.length ?? 0))
      const expected = (numerator + divisor / 2n) / divisor
      expect(cents(close.value)).toBe(expected)
      expect(cents(position.value)).toBe(expected)
      positions += expected
    }

    const portfolio = await (await api.get('/api/investments/dashboard')).json()
    const panel = await (await api.get('/api/dashboard')).json()
    const history = await (await api.get('/api/net-worth/history')).json()
    const series = await (await api.get('/api/investments/performance/series?kind=all&range=1W')).json()
    expect(series.points).toHaveLength(7)
    expect(series.points.at(-1).value).toBe(portfolio.value)
    await page.goto('/investments/dashboard')
    for (const [name, max] of [['1D', '1'], ['1W', '6']]) {
      await page.getByRole('button', { name, exact: true }).click()
      await expect(page.getByRole('slider')).toHaveAttribute('max', max)
    }
    expect(cents(portfolio.positions_value)).toBe(positions)
    expect(cents(portfolio.value)).toBe(positions + 60_000n)
    expect(panel).toMatchObject({
      net_savings: '662.45', available: '912.45',
      investments: { cash: '600.00', positions_value: portfolio.positions_value, estimated: false },
    })
    expect(cents(panel.net_worth)).toBe(91_245n + cents(portfolio.value))
    expect(history.periods.at(-1).net_worth).toBe(panel.net_worth)
  } finally {
    // Only erase the disposable User this test just created.
    const session = await (await api.get('/auth/session')).json()
    expect(session.user?.email).toBe(email)
    const erased = await api.delete('/users/me', {
      headers: { 'X-CSRFToken': session.csrf_token }, data: { password: PASSWORD },
    })
    expect(erased.status()).toBe(204)
  }
})
