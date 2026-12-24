import { openMovementFilters } from './support/filters.js'
import type { Page, Route } from '@playwright/test'
import { createAccount, createBudget, createExpense, createIncome, savePreferences } from './support/ledger.js'
import { expect, test } from './support/qa.js'
import { signUp } from './support/session.js'

const panamaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Panama' }).format(new Date())
const thisMonth = () => panamaToday().slice(0, 7)

function shiftMonth(month: string, offset: number) {
  const total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + offset
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

/** "Noviembre 2026", as the screens write a month. */
function monthLabel(month: string) {
  const name = new Intl.DateTimeFormat('es', { timeZone: 'UTC', month: 'long' }).format(new Date(`${month}-01T00:00:00Z`))
  return `${name[0].toUpperCase()}${name.slice(1)} ${month.slice(0, 4)}`
}

const rows = (page: Page) => page.getByRole('main').getByRole('listitem')
const row = (page: Page, title: string, action: string) =>
  page.getByRole('link', { name: new RegExp(`^${title}.*\\. ${action}$`) })
const expenseRows = (page: Page) => page.getByRole('link', { name: /\. Editar gasto$/ })
const otherRows = (page: Page) => page.getByRole('link', { name: /\. Editar (ingreso|transferencia|compra|venta|dividendo)$/ })
const showMore = (page: Page) => page.getByRole('button', { name: 'Mostrar más' })

/** A request the test lets through only when it says so. */
function gate() {
  let open: () => void = () => {}
  const opened = new Promise<void>((resolve) => {
    open = resolve
  })
  return { open, opened }
}

/** Two Expenses (today and two months ago) in Corriente and an Income today in Ahorro. */
async function seed(page: Page) {
  const checking = await createAccount(page.request, { name: 'Corriente', opening_balance: '1000.00' })
  const savings = await createAccount(page.request, { name: 'Ahorro', type: 'savings', opening_balance: '300.00' })
  await createExpense(page.request, { account_id: checking.id, amount: '4.00', date: panamaToday(), description: 'Café de hoy' })
  await createExpense(page.request, {
    account_id: checking.id,
    amount: '30.00',
    date: `${shiftMonth(thisMonth(), -2)}-15`,
    description: 'Libros antiguos',
  })
  await createIncome(page.request, { account_id: savings.id, amount: '500.00', date: panamaToday(), description: 'Salario de hoy' })
  return { checking, savings }
}

test.describe('an explicit choice of every value prevails over the saved filters', () => {
  test('clearing both days of the current month shows every day, and Quitar filtros goes back', async ({ page }) => {
    await signUp(page.request)
    await seed(page)

    await page.goto('/movements')
    await openMovementFilters(page)
    await expect(rows(page)).toHaveCount(2)
    await page.getByLabel('Desde').fill('')
    await expect(rows(page)).toHaveCount(3)
    await page.getByLabel('Hasta').fill('')
    await expect(page.getByLabel('Hasta')).toHaveValue('')
    await expect(page.getByLabel('Desde')).toHaveValue('')
    await expect(rows(page)).toHaveCount(3)
    await expect(row(page, 'Libros antiguos', 'Editar gasto')).toBeVisible()

    // The address keeps the choice, so a reload or a shared link shows the same.
    await page.reload()
    await openMovementFilters(page)
    await expect(rows(page)).toHaveCount(3)
    await expect(page.getByLabel('Desde')).toHaveValue('')

    await page.getByRole('button', { name: 'Quitar filtros' }).click()
    await expect(rows(page)).toHaveCount(2)
    await expect(page.getByLabel('Desde')).toHaveValue(`${thisMonth()}-01`)
  })

  test('Todos los tipos widens a saved type', async ({ page }) => {
    await signUp(page.request)
    await seed(page)
    await savePreferences(page.request, { movement_type: 'expense', period: 'all' })

    await page.goto('/movements')
    await openMovementFilters(page)
    await expect(rows(page)).toHaveCount(2)
    await expect(page.getByLabel('Tipo')).toHaveValue('expense')
    await page.getByLabel('Tipo').selectOption('')
    await expect(page.getByLabel('Tipo')).toHaveValue('')
    await expect(rows(page)).toHaveCount(3)
    await page.reload()
    await expect(rows(page)).toHaveCount(3)
    await expect(page.getByLabel('Tipo')).toHaveValue('')
  })

  test('Todas las Cuentas widens a saved Account', async ({ page }) => {
    await signUp(page.request)
    const { savings } = await seed(page)
    await savePreferences(page.request, { account_id: savings.id, period: 'all' })

    await page.goto('/movements')
    await openMovementFilters(page)
    await expect(rows(page)).toHaveCount(1)
    await page.getByLabel('Cuenta').selectOption('')
    await expect(page.getByLabel('Cuenta')).toHaveValue('')
    await expect(rows(page)).toHaveCount(3)
  })

  test('widening the type of an older route keeps its other filters', async ({ page }) => {
    await signUp(page.request)
    await seed(page)

    // Gastos shows every day, whatever the preferences say.
    await page.goto('/expenses')
    await expect(rows(page)).toHaveCount(2)
    await page.getByLabel('Tipo').selectOption('')
    await expect(page).toHaveURL(/\/movements\?/)
    await expect(rows(page)).toHaveCount(3)
    await expect(row(page, 'Libros antiguos', 'Editar gasto')).toBeVisible()
    await expect(page.getByLabel('Desde')).toHaveValue('')
  })
})

test.describe('a new filter never shows the records of the previous one', () => {
  test('the rows of the previous filter leave while the new one loads', async ({ page }) => {
    await signUp(page.request)
    await seed(page)
    await savePreferences(page.request, { period: 'all' })
    const incomes = gate()
    await page.route('**/api/movements?*', async (route: Route) => {
      if (new URL(route.request().url()).searchParams.get('type') === 'income') await incomes.opened
      await route.continue()
    })

    await page.goto('/movements')
    await openMovementFilters(page)
    await expect(rows(page)).toHaveCount(3)
    await page.getByLabel('Tipo').selectOption('income')
    await expect(page.getByText('Cargando tus movimientos…')).toBeVisible()
    await expect(row(page, 'Libros antiguos', 'Editar gasto')).toBeHidden()
    await expect(page.getByText(/^Mostrando/)).toBeHidden()

    incomes.open()
    await expect(rows(page)).toHaveCount(1)
    await expect(row(page, 'Salario de hoy', 'Editar ingreso')).toBeVisible()
  })

  test('the pages of two filters never mix', async ({ page }) => {
    await signUp(page.request)
    await seed(page)
    await savePreferences(page.request, { period: 'all' })
    const expenses = gate()
    const secondPage = gate()
    await page.route('**/api/movements?*', async (route: Route) => {
      // One record per page, so three records make three pages.
      const url = new URL(route.request().url())
      url.searchParams.set('page_size', '1')
      if (url.searchParams.get('type') === 'expense') await expenses.opened
      else if (url.searchParams.get('page') === '2') await secondPage.opened
      await route.continue({ url: url.toString() })
    })

    await page.goto('/movements')
    await openMovementFilters(page)
    await expect(rows(page)).toHaveCount(1)
    await expect(page.getByText('Mostrando 1 de 3 movimientos.')).toBeVisible()

    // While the Expenses load, nothing of every type stays to be extended.
    await page.getByLabel('Tipo').selectOption('expense')
    await expect(rows(page)).toHaveCount(0)
    await expect(showMore(page)).toHaveCount(0)
    expenses.open()
    await expect(page.getByText('Mostrando 1 de 2 movimientos.')).toBeVisible()
    await showMore(page).click()
    await expect(expenseRows(page)).toHaveCount(2)
    await expect(otherRows(page)).toHaveCount(0)

    // A second page asked before the filter changed never joins the new one.
    await page.getByLabel('Tipo').selectOption('')
    await expect(page.getByText('Mostrando 1 de 3 movimientos.')).toBeVisible()
    await showMore(page).click()
    await page.getByLabel('Tipo').selectOption('expense')
    await expect(page.getByText('Mostrando 1 de 2 movimientos.')).toBeVisible()
    await showMore(page).click()
    await expect(page.getByText('Mostrando 2 de 2 movimientos.')).toBeVisible()
    secondPage.open()
    await page.waitForLoadState('networkidle')
    // The late page neither joins the Expenses nor takes away the page they already showed.
    await expect(otherRows(page)).toHaveCount(0)
    await expect(expenseRows(page)).toHaveCount(2)
    await expect(page.getByText('Mostrando 2 de 2 movimientos.')).toBeVisible()
  })
})

test.describe('the Budgets of a month are never shown under another', () => {
  test('the totals of the month left leave while the next one loads', async ({ page }) => {
    await signUp(page.request)
    const account = await createAccount(page.request)
    await createBudget(page.request, { month: thisMonth(), amount: '300.00' })
    await createExpense(page.request, { account_id: account.id, amount: '20.00', date: panamaToday() })
    const previous = shiftMonth(thisMonth(), -1)
    const previousMonth = gate()
    await page.route('**/api/budgets?*', async (route: Route) => {
      if (new URL(route.request().url()).searchParams.get('month') === previous) await previousMonth.opened
      await route.continue()
    })

    await page.goto('/budgets')
    await expect(page.getByRole('region', { name: 'Resumen del mes' })).toBeVisible()
    await page.getByRole('link', { name: 'Mes anterior' }).click()
    await expect(page.getByText(monthLabel(previous), { exact: true })).toBeVisible()
    await expect(page.getByText('Cargando tus Presupuestos…')).toBeVisible()
    await expect(page.getByRole('region', { name: 'Resumen del mes' })).toBeHidden()

    previousMonth.open()
    await expect(page.getByRole('heading', { name: `Sin Presupuestos en ${monthLabel(previous)}` })).toBeVisible()
  })

  test('the Restante hint names the month of an Expense dated in another month', async ({ page }) => {
    await signUp(page.request)
    await createAccount(page.request)
    const previous = shiftMonth(thisMonth(), -1)

    await page.goto('/dashboard')
    await page.getByRole('button', { name: 'Registrar gasto' }).click()
    const sheet = page.getByRole('dialog', { name: 'Registrar gasto' })
    await sheet.getByLabel('Monto', { exact: true }).fill('5')
    await sheet.getByText('Transporte', { exact: true }).click()
    await expect(sheet.getByText('Transporte no tiene Presupuesto este mes; el gasto se registra igual.')).toBeVisible()
    await sheet.getByLabel('Fecha').fill(`${previous}-15`)
    await expect(
      sheet.getByText(`Transporte no tiene Presupuesto en ${monthLabel(previous)}; el gasto se registra igual.`),
    ).toBeVisible()
    await expect(sheet.getByText(/este mes/)).toHaveCount(0)

    await sheet.getByRole('button', { name: /Registrar gasto/ }).click()
    await expect(sheet).toBeHidden()
    await expect(page.getByRole('status').filter({ hasText: 'Gasto de $5.00 registrado.' })).toContainText(
      `Transporte no tiene Presupuesto en ${monthLabel(previous)}.`,
    )
  })
})
