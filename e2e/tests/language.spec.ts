import type { Page } from '@playwright/test'
import {
  categoryIdOf,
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

const inEnglish = (page: Page) => page.addInitScript(() => localStorage.setItem('okane:language', 'en'))

/** The lines a screen shows or announces that read as Spanish; the name of the language itself is one on purpose. */
const spanishOn = (page: Page) =>
  page.evaluate(() => {
    const lines = [document.title, ...document.body.innerText.split('\n')]
    for (const name of ['aria-label', 'aria-valuetext', 'title', 'placeholder']) {
      for (const element of document.querySelectorAll(`[${name}]`)) lines.push(element.getAttribute(name) ?? '')
    }
    for (const option of document.querySelectorAll('option')) lines.push(option.textContent ?? '')
    const spanish = /[áéíóúñ¿¡«»]|\b(de|del|el|la|los|las|un|una|tus?|con|por|para|sin|que|se|y|en|es|Cuentas?|Gastos?|Ingresos?|Compras?|Ventas?|Fecha|Tipo|Saldo|Monto|Valor|Total de|Activos?|Unidades|Resumen|Mes)\b/
    return [...new Set(lines.map((line) => line.trim()).filter((line) => line !== 'Español' && spanish.test(line)))]
  })

test('the language is chosen in Preferences, holds after a reload and goes back', async ({ page }) => {
  await signUp(page.request)
  await page.goto('/settings')
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')

  await page.getByLabel('Idioma').selectOption('English')

  await expect(page.getByRole('heading', { level: 1, name: 'Preferences' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('button', { name: 'Save preferences' })).toBeVisible()
  await expectScreenQuality(page, 'settings-english')

  await page.goto('/accounts')
  await expect(page.getByRole('heading', { level: 1, name: 'Accounts' })).toBeVisible()

  await page.goto('/settings')
  await page.getByLabel('Language').selectOption('Español')
  await expect(page.getByRole('heading', { level: 1, name: 'Preferencias' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
})

/** Opens every screen and fails on each one that shows Spanish. */
async function expectEnglishOn(page: Page, screens: string[]) {
  for (const path of screens) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect.soft(await spanishOn(page), path).toEqual([])
    if (['/dashboard', '/movements', '/investments/securities', '/accounts/create'].includes(path)) {
      await expectScreenQuality(page, `english${path.replaceAll('/', '-')}`)
    }
  }
}

test('no screen of the daily money mixes Spanish into English', async ({ page }) => {
  // It walks many screens.
  test.slow()
  await inEnglish(page)
  await signUp(page.request)
  const spending = await createAccount(page.request, { name: 'Checking' })
  const savings = await createAccount(page.request, { name: 'Rainy day', type: 'savings', opening_balance: '-25.00' })
  const expense = await createExpense(page.request, { account_id: spending.id, amount: '12.50', description: 'Lunch' })
  const income = await createIncome(page.request, { account_id: spending.id, amount: '800.00', description: 'Pay' })
  const transfer = await createTransfer(page.request, {
    source_account_id: spending.id, destination_account_id: savings.id, description: 'Set aside',
  })
  const budget = await createBudget(page.request, { month: panamaToday().slice(0, 7), amount: '10.00' })

  await expectEnglishOn(page, [
    '/dashboard', '/menu', '/accounts', '/accounts/create', `/accounts/${spending.id}/statement`, `/accounts/${spending.id}/edit`,
    `/accounts/${savings.id}/delete`, '/movements', '/expenses', '/expenses/create', `/expenses/${expense.id}/edit`,
    `/expenses/${expense.id}/delete`, '/incomes', '/incomes/create', `/incomes/${income.id}/edit`, `/incomes/${income.id}/delete`,
    '/transfers', '/transfers/create', `/transfers/${transfer.id}/edit`, `/transfers/${transfer.id}/delete`,
    '/budgets', '/budgets/create', `/budgets/${budget.id}/edit`, `/budgets/${budget.id}/delete`,
  ])
})

test('no other screen mixes Spanish into English', async ({ page }) => {
  // It walks many screens.
  test.slow()
  await inEnglish(page)
  await signUp(page.request)
  const spending = await createAccount(page.request, { name: 'Checking' })
  const broker = await createAccount(page.request, { name: 'Broker', type: 'investment' })
  const rule = await createRecurringPayment(page.request, {
    account_id: spending.id, start_date: panamaToday(), day_of_month: 31, description: 'Rent',
  })
  const asset = await findAsset(page.request, 'AAPL')
  const trade = await recordTrade(page.request, 'buy', {
    account_id: broker.id, asset_id: asset.id, units: '2', unit_price: '100.25', commission: '1.00',
  })
  const food = await categoryIdOf(page.request, 'food')

  await expectEnglishOn(page, [
    '/recurring-payments', '/recurring-payments/create', `/recurring-payments/${rule.id}/edit`, `/recurring-payments/${rule.id}/delete`,
    `/recurring-payments/occurrences/${rule.occurrences[0].id}/confirm`, `/recurring-payments/occurrences/${rule.occurrences[0].id}/cancel`,
    '/income-sources', '/income-sources/create', '/categories', '/categories/create', `/categories/${food}/edit`, `/categories/${food}/archive`,
    '/investments/dashboard', '/investments/securities', '/investments/securities?tab=activos',
    '/investments/securities?tab=estadisticas', '/investments/securities?tab=transacciones', '/investments/securities?tab=eventos',
    '/investments/crypto', '/investments/performance', '/investments/transactions', '/investments/transactions/buy',
    '/investments/transactions/sell', '/investments/transactions/dividend', `/investments/transactions/${trade.id}/edit`,
    `/investments/transactions/${trade.id}/delete`, `/investments/assets/${asset.id}/price`,
    '/settings', '/settings/integrations', '/profile/change-password', '/profile/delete', '/savings/projection', '/nowhere',
  ])
})

test('the sign-in screens speak the language of the device', async ({ page }) => {
  await inEnglish(page)
  for (const path of ['/login', '/register', '/forgot-password', '/reset-password/x']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect.soft(await spanishOn(page), path).toEqual([])
  }
})

test('a Category keeps its stored name, and what the server rejects reads in English', async ({ page, expectedProblems }) => {
  // The repeated name is the server's to reject.
  expectedProblems.push(/status of 400/)
  await inEnglish(page)
  await signUp(page.request)
  await page.goto('/categories')
  await page.getByRole('link', { name: /^Food/ }).click()
  await page.getByTitle('Pizza').click()
  await page.getByRole('button', { name: 'Save changes' }).click()

  await expect(page.getByRole('status').filter({ hasText: 'You saved the changes to the category Food.' })).toBeVisible()
  const { results } = await (await page.request.get('/api/categories')).json()
  expect(results.find((category: { key: string }) => category.key === 'food')).toMatchObject({ name: 'Alimentación', icon: 'pizza' })

  await page.goto('/categories/create')
  await page.getByLabel('Name').fill('Vivienda')
  await page.getByRole('button', { name: 'Create category' }).click()
  await expect(page.getByText('You already have a category with that name. Choose another one.')).toBeVisible()
})
