import type { Page } from '@playwright/test'
import {
  createAccount,
  createBudget,
  createExpense,
  createIncome,
  createRecurringPayment,
  createTransfer,
  findAsset,
  recordTrade,
} from './support/ledger.js'
import { expect, expectScreenQuality, test } from './support/qa.js'
import { signUp } from './support/session.js'

const panamaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Panama' }).format(new Date())

/** Every amount the page carries, seen or only announced. Form fields hold what the User types, so they do not count. */
const amountsOn = (page: Page) =>
  page.evaluate(() => {
    const texts = [document.body.innerText, document.body.textContent ?? '']
    for (const element of document.querySelectorAll('[aria-label], [aria-valuetext], [title]')) {
      for (const name of ['aria-label', 'aria-valuetext', 'title']) texts.push(element.getAttribute(name) ?? '')
    }
    return texts.flatMap((text) => text.match(/\$\s?\d[\d,.]*/g) ?? [])
  })

test('hiding the amounts covers every screen, survives a reload and gives them back', async ({ page }) => {
  // It walks every screen that shows money.
  test.slow()
  await signUp(page.request)
  const spending = await createAccount(page.request)
  const savings = await createAccount(page.request, { name: 'Ahorro', type: 'savings', opening_balance: '-25.00' })
  const broker = await createAccount(page.request, { name: 'Bróker', type: 'investment' })
  const expense = await createExpense(page.request, { account_id: spending.id, amount: '12.50', description: 'Almuerzo' })
  const income = await createIncome(page.request, { account_id: spending.id, amount: '800.00' })
  const transfer = await createTransfer(page.request, { source_account_id: spending.id, destination_account_id: savings.id })
  const budget = await createBudget(page.request, { month: panamaToday().slice(0, 7), amount: '10.00' })
  const rule = await createRecurringPayment(page.request, { account_id: spending.id, start_date: panamaToday() })
  const asset = await findAsset(page.request, 'AAPL')
  const trade = await recordTrade(page.request, 'buy', {
    account_id: broker.id, asset_id: asset.id, units: '2', unit_price: '100.25', commission: '1.00',
  })

  await page.goto('/dashboard')
  await expect(page.getByText('$1,687.50').first()).toBeVisible()
  expect((await amountsOn(page)).length).toBeGreaterThan(5)

  await page.getByRole('button', { name: 'Ocultar montos' }).click()

  await expect(page.getByRole('button', { name: 'Mostrar montos' })).toBeFocused()
  expect(await amountsOn(page)).toEqual([])
  await expectScreenQuality(page, 'amounts-hidden-dashboard')

  const screens = [
    '/dashboard', '/accounts', `/accounts/${spending.id}/statement`, `/accounts/${spending.id}/edit`,
    `/accounts/${savings.id}/delete`, '/movements', '/expenses', '/incomes', '/transfers', `/expenses/${expense.id}/delete`,
    `/incomes/${income.id}/delete`, `/transfers/${transfer.id}/delete`, '/budgets', `/budgets/${budget.id}/delete`,
    '/recurring-payments', `/recurring-payments/${rule.id}/delete`, '/income-sources', '/categories',
    '/investments/dashboard', '/investments/securities', '/investments/securities?tab=activos', '/investments/crypto',
    '/investments/performance', '/investments/transactions', `/investments/transactions/${trade.id}/delete`,
    `/investments/assets/${asset.id}/price`,
  ]
  for (const path of screens) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(await amountsOn(page), `${path} shows an amount`).toEqual([])
    if (['/budgets', '/investments/securities', '/movements'].includes(path)) {
      await expectScreenQuality(page, `amounts-hidden${path.replaceAll('/', '-')}`)
    }
  }

  await page.goto('/accounts')
  await page.getByRole('button', { name: 'Mostrar montos' }).click()
  await expect(page.getByRole('main').getByText('−$25.00').or(page.getByRole('main').getByText('$75.00')).first()).toBeVisible()
})

test('hiding the amounts keeps what a form holds and covers a notice already on screen', async ({ page }) => {
  await signUp(page.request)
  await createAccount(page.request)
  await page.goto('/expenses/create')
  const amount = page.getByLabel('Monto', { exact: true })
  await amount.fill('7.25')
  await page.getByRole('main').getByText('Alimentación').click()

  await page.getByRole('button', { name: 'Ocultar montos' }).click()
  await expect(amount).toHaveValue('7.25')
  await page.getByRole('button', { name: 'Mostrar montos' }).click()
  await page.getByRole('main').getByRole('button', { name: 'Registrar gasto' }).click()

  const notice = page.getByRole('status').filter({ hasText: '$7.25' })
  await expect(notice).toBeVisible()
  await page.getByRole('button', { name: 'Ocultar montos' }).click()

  await expect(page.getByRole('status').filter({ hasText: 'gasto de $••••' })).toBeVisible()
  expect(await amountsOn(page)).toEqual([])
})
