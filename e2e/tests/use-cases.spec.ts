import type { Page } from '@playwright/test'
import {
  categoryIdOf,
  createAccount,
  createBudget,
  createExpense,
  createIncome,
  createToken,
  findAsset,
  incomeSourceIdOf,
} from './support/ledger.js'
import { expect, test } from './support/qa.js'
import { PASSWORD, signUp } from './support/session.js'

/**
 * Use cases from docs/matrices.md that no other spec walks end to end: archiving an
 * Account from its delete screen, renaming an Income Source, the public API beyond
 * a single Expense, and the token revocation that a password change implies.
 */

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:8000'
const panamaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Panama' }).format(new Date())

/** Fails the test if the page ever opens a browser alert, confirm or prompt. */
function forbidBrowserDialogs(page: Page) {
  page.on('dialog', (dialog) => {
    throw new Error(`Unexpected browser dialog: ${dialog.message()}`)
  })
}

const accountRow = (page: Page, name: string) => page.getByRole('link', { name: new RegExp(`^${name} .*Editar cuenta$`) })

test('a savings Account keeps its interest rate and an investment one counts its opening balance as the first Aporte', async ({ page }) => {
  forbidBrowserDialogs(page)
  await signUp(page.request)

  await page.goto('/accounts/create')
  await page.getByLabel('Nombre', { exact: true }).fill('Ahorro meta')
  await page.locator('input[value=savings]').check()
  await page.getByLabel('Saldo inicial', { exact: true }).fill('2500')
  await page.getByLabel('Fecha de inicio del registro').fill('2026-01-01')
  await page.getByLabel('Tasa de interés anual (%)').fill('4.25')
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click()
  await expect(page).toHaveURL(/\/accounts$/)
  const savings = page.getByRole('region', { name: 'Ahorro' })
  await expect(accountRow(page, 'Ahorro meta')).toContainText('Tasa anual 4.25%')
  await expect(savings).toContainText('$2,500.00')

  // Only a savings Account asks for a rate.
  await page.goto('/accounts/create')
  await page.getByLabel('Nombre', { exact: true }).fill('Bróker')
  await page.locator('input[value=investment]').check()
  await expect(page.getByLabel('Tasa de interés anual (%)')).toHaveCount(0)
  await page.getByLabel('Saldo inicial', { exact: true }).fill('1000')
  await page.getByLabel('Fecha de inicio del registro').fill('2026-01-01')
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click()
  await expect(page).toHaveURL(/\/accounts$/)
  await expect(page.getByRole('region', { name: 'Inversión' })).toContainText('Bróker')
  await expect(page.getByRole('region', { name: 'Saldo total' })).toContainText('$3,500.00')

  const { results } = (await (await page.request.get('/api/accounts')).json()) as {
    results: { name: string; type: string; annual_interest_rate: string | null; net_contribution: string | null }[]
  }
  const saved = results.find((account) => account.name === 'Ahorro meta')
  expect(saved?.type).toBe('savings')
  expect(Number(saved?.annual_interest_rate)).toBe(0.0425)
  expect(results.find((account) => account.name === 'Bróker')).toMatchObject({ type: 'investment', net_contribution: '1000.00' })

  // The edit screen keeps the type and rate, and never offers to rewrite the Balance.
  await accountRow(page, 'Ahorro meta').click()
  await expect(page.getByLabel('Saldo inicial', { exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Tasa de interés anual (%)')).toHaveValue('4.25')
})

test('an Account with movements is archived from its delete screen and keeps its Balance in the totals', async ({ page }) => {
  forbidBrowserDialogs(page)
  await signUp(page.request)
  const old = await createAccount(page.request, { name: 'Ahorro viejo', opening_balance: '500.00' })
  await createAccount(page.request, { name: 'Cuenta corriente', opening_balance: '1000.00' })
  await createExpense(page.request, { account_id: old.id, amount: '20.00', description: 'Cargo anual' })

  await page.goto('/accounts')
  await accountRow(page, 'Ahorro viejo').click()
  await page.getByRole('link', { name: 'Archivar esta cuenta' }).click()
  await expect(page).toHaveURL(new RegExp(`/accounts/${old.id}/delete$`))
  await expect(page.getByRole('heading', { name: 'Archivar cuenta', level: 1 })).toBeVisible()
  await expect(page.getByText('Esta Cuenta tiene movimientos, así que no se borra: se archiva.')).toBeVisible()
  await expect(page.getByText(/su Saldo de \$480\.00 y su historial seguirán contando/)).toBeVisible()
  await page.getByRole('button', { name: 'Archivar cuenta', exact: true }).click()

  await expect(page).toHaveURL(/\/accounts$/)
  await expect(page.getByRole('status').filter({ hasText: 'Archivaste' })).toHaveText(
    'Archivaste Ahorro viejo. Su Saldo de $480.00 sigue en tus totales.',
  )
  const archived = page.getByRole('region', { name: 'Archivadas' })
  await expect(accountRow(page, 'Ahorro viejo')).toBeVisible()
  await expect(archived).toContainText('Ahorro viejo')
  await expect(archived).toContainText('$480.00')
  const total = page.getByRole('region', { name: 'Saldo total' })
  await expect(total).toContainText('$1,480.00')
  await expect(total).toContainText('Incluye las archivadas.')

  // The record survives: same history, but nothing new is offered on it.
  const stored = await page.request.get(`/api/accounts/${old.id}`).then((response) => response.json())
  expect(stored.archived_at).not.toBeNull()
  expect(stored.balance).toBe('480.00')
  await page.goto('/incomes/create')
  await expect(page.getByLabel('Cuenta', { exact: true }).locator('option')).toHaveText(['Cuenta corriente'])

  // Opening the delete screen again says it is already archived and offers nothing to confirm.
  await page.goto(`/accounts/${old.id}/delete`)
  await expect(page.getByRole('heading', { name: 'Esta Cuenta ya está archivada', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: /Archivar cuenta|Eliminar cuenta/ })).toHaveCount(0)
})

test('renaming an Income Source keeps its Incomes and shows the new name on them', async ({ page, expectedProblems }) => {
  // api-service refuses the duplicate name with a 400 that the browser logs.
  expectedProblems.push(/status of 400/)
  forbidBrowserDialogs(page)
  await signUp(page.request)
  const account = await createAccount(page.request, { name: 'Cuenta corriente' })
  const salary = await incomeSourceIdOf(page.request, 'salary')
  await createIncome(page.request, {
    account_id: account.id,
    amount: '1000.00',
    date: panamaToday(),
    description: 'Quincena',
    income_source_id: salary,
  })

  await page.goto('/income-sources')
  await page.getByRole('link', { name: /^Salario.*Editar Fuente de ingreso$/ }).click()
  await expect(page).toHaveURL(new RegExp(`/income-sources/${salary}/edit$`))
  await expect(page.getByRole('heading', { name: 'Editar Fuente de ingreso', level: 1 })).toBeVisible()
  const name = page.getByLabel('Nombre')
  await expect(name).toHaveValue('Salario')
  // It has an Income, so the screen offers archiving rather than deleting.
  await expect(page.getByRole('link', { name: 'Archivar esta Fuente' })).toBeVisible()

  // An empty name is explained before sending; a name already in use is refused and the draft stays.
  await name.fill('')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByText('Escribe el nombre de la Fuente de ingreso.')).toBeVisible()
  await name.fill('Intereses')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByText('Ya tienes una Fuente de ingreso con ese nombre. Elige otro.')).toBeVisible()
  await expect(name).toHaveValue('Intereses')

  await name.fill('Salario principal')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page).toHaveURL(/\/income-sources(\?.*)?$/)
  await expect(page.getByRole('status').filter({ hasText: 'Guardaste' })).toHaveText(
    'Guardaste los cambios de la Fuente de ingreso Salario principal.',
  )
  const renamed = page.getByRole('link', { name: /^Salario principal.*Editar Fuente de ingreso$/ })
  await expect(renamed).toContainText('$1,000.00')
  await expect(page.getByRole('link', { name: /^Salario .*Editar Fuente de ingreso$/ })).toHaveCount(1)

  // The past Income shows the new name and keeps the Source when it is opened.
  await page.goto('/movements?type=income')
  const income = page.getByRole('link', { name: /^Quincena.*Salario principal.*Editar ingreso$/ })
  await expect(income).toBeVisible()
  await income.click()
  await expect(page.getByLabel('Fuente de ingreso')).toHaveValue(String(salary))
  await expect(page.getByLabel('Fuente de ingreso').locator('option:checked')).toHaveText('Salario principal')
})

/** A call the way a script makes it: only the token, no cookie, no CSRF. */
function asScript(secret: string, path: string, init: { method?: string; key?: string; body?: unknown } = {}) {
  return fetch(baseURL + path, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${secret}`,
      ...(init.key ? { 'Idempotency-Key': init.key } : {}),
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  })
}

test('the public API reads Budgets and records every movement type under the rules of the app', async ({ page }) => {
  await signUp(page.request)
  const today = panamaToday()
  const month = today.slice(0, 7)
  const checking = await createAccount(page.request, { name: 'Cuenta corriente', opening_balance: '1000.00' })
  const broker = await createAccount(page.request, { name: 'Bróker', type: 'investment', opening_balance: '0.00' })
  const food = await categoryIdOf(page.request, 'food')
  const salary = await incomeSourceIdOf(page.request, 'salary')
  const asset = await findAsset(page.request, 'aapl', 'XNAS')
  await createBudget(page.request, { month, category_id: food, amount: '300.00' })
  await createExpense(page.request, { account_id: checking.id, category_id: food, amount: '40.00', date: today })
  const { secret } = await createToken(page.request, 'Script de prueba', ['finance:read', 'movements:create'])

  // A session cookie never stands in for the token.
  expect((await page.request.get('/api/v1/accounts')).status()).toBe(401)

  // Budgets: one row per Category of the month, with what was spent and what remains.
  const budgets = await asScript(secret, `/api/v1/budgets?month=${month}`)
  expect(budgets.status).toBe(200)
  const sheet = (await budgets.json()) as { month: string; results: { category_id: number; id: number | null; amount: string | null; spent: string; remaining: string | null; exceeded: boolean }[] }
  expect(sheet.month).toBe(month)
  expect(sheet.results.find((row) => row.category_id === food)).toMatchObject({
    amount: '300.00',
    spent: '40.00',
    remaining: '260.00',
    exceeded: false,
  })
  expect(sheet.results.filter((row) => row.id === null).every((row) => row.remaining === null)).toBe(true)

  const create = async (key: string, body: Record<string, unknown>) => {
    const response = await asScript(secret, '/api/v1/movements', { method: 'POST', key, body })
    return { status: response.status, body: await response.json() }
  }
  const income = await create('income-1', { type: 'income', account_id: checking.id, amount: '200.00', income_source_id: salary, description: 'Pago' })
  expect(income).toMatchObject({ status: 201, body: { type: 'income' } })
  const transfer = await create('transfer-1', { type: 'transfer', source_account_id: checking.id, destination_account_id: broker.id, amount: '500.00' })
  expect(transfer).toMatchObject({ status: 201, body: { type: 'transfer' } })
  const buy = await create('buy-1', { type: 'buy', account_id: broker.id, asset_id: asset.id, units: '2', unit_price: '100.00', commission: '1.00' })
  expect(buy).toMatchObject({ status: 201, body: { type: 'buy' } })

  // The same rules as the screens: no selling past the Position, no Expense on an investment Account.
  expect((await create('sell-too-many', { type: 'sell', account_id: broker.id, asset_id: asset.id, units: '5', unit_price: '120.00' })).status).toBe(400)
  expect((await create('expense-on-broker', { type: 'expense', account_id: broker.id, category_id: food, amount: '5.00' })).status).toBe(400)

  // A refused call does not use up its key: the same key then records the corrected sale.
  const sell = await create('sell-too-many', { type: 'sell', account_id: broker.id, asset_id: asset.id, units: '1', unit_price: '120.00' })
  expect(sell, JSON.stringify(sell.body)).toMatchObject({ status: 201, body: { type: 'sell' } })
  const dividend = await create('dividend-1', { type: 'dividend', account_id: broker.id, asset_id: asset.id, amount: '3.50' })
  expect(dividend).toMatchObject({ status: 201, body: { type: 'dividend' } })

  // Balances follow: 1000 - 40 + 200 - 500 = 660; 500 - 201 + 120 + 3.50 = 422.50.
  const accounts = (await (await asScript(secret, '/api/v1/accounts')).json()) as { results: { id: number; balance: string }[] }
  expect(accounts.results.find((account) => account.id === checking.id)?.balance).toBe('660.00')
  expect(accounts.results.find((account) => account.id === broker.id)?.balance).toBe('422.50')

  const investing = await (await asScript(secret, '/api/v1/movements?type=buy&type=sell&type=dividend')).json()
  expect(investing.total).toBe(3)
  const ofChecking = await (await asScript(secret, `/api/v1/movements?account_id=${checking.id}`)).json()
  expect(ofChecking.total).toBe(3)
  const fromSalary = await (await asScript(secret, `/api/v1/movements?type=income&income_source_id=${salary}`)).json()
  expect(fromSalary.total).toBe(1)
  expect(fromSalary.results[0]).toMatchObject({ type: 'income', amount: '200.00', income_source_id: salary })

  // The app shows the same records once each and the same Balances.
  await page.goto('/movements')
  await expect(page.getByRole('status').filter({ hasText: 'Mostrando' })).toHaveText('Mostrando 6 de 6 movimientos.')
  await page.goto('/accounts')
  await expect(accountRow(page, 'Cuenta corriente')).toContainText('$660.00')
  await expect(accountRow(page, 'Bróker')).toContainText('$422.50')
})

test('changing the password revokes every personal token', async ({ page }) => {
  forbidBrowserDialogs(page)
  await signUp(page.request)
  await createToken(page.request, 'Hoja de cálculo', ['finance:read'])

  await page.goto('/settings/integrations')
  const row = page.getByRole('listitem').filter({ hasText: 'Hoja de cálculo' })
  await expect(row).toBeVisible()
  await expect(row).not.toContainText('Revocado el')

  await page.goto('/profile/change-password')
  await page.getByLabel('Contraseña actual').fill(PASSWORD)
  await page.getByLabel('Contraseña nueva').fill('another-horse-battery')
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Tu contraseña se cambió' })).toBeVisible()

  // Checked on the screen and the session API only: calls with a revoked token count against the address's limit.
  await page.goto('/settings/integrations')
  await expect(row).toContainText('Revocado el')
  await expect(page.getByRole('button', { name: 'Revocar token Hoja de cálculo' })).toHaveCount(0)
  const listed = (await (await page.request.get('/api/settings/tokens')).json()) as { results?: { name: string; revoked_at: string | null }[] } | { name: string; revoked_at: string | null }[]
  const tokens = Array.isArray(listed) ? listed : listed.results ?? []
  expect(tokens.find((token) => token.name === 'Hoja de cálculo')?.revoked_at).toBeTruthy()
})
