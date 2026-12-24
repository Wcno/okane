import { openMovementFilters } from './support/filters.js'
import type { Page } from '@playwright/test'
import { expect, expectScreenQuality, test } from './support/qa.js'
import { createAccount, createIncome, incomeSourceIdOf } from './support/ledger.js'
import { signUp } from './support/session.js'

const panamaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Panama' }).format(new Date())

/** The row of an active Income Source in the list: one link to its edit screen. */
const sourceRow = (page: Page, name: string) =>
  page.getByRole('link', { name: new RegExp(`^${name}.*Editar Fuente de ingreso$`) })

for (const colorScheme of ['light', 'dark'] as const) {
  test(`income sources lifecycle in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await signUp(page.request)
    const account = await createAccount(page.request, { name: 'Cuenta corriente' })
    const today = panamaToday()

    // The four initial Sources come with nothing received this month.
    await page.goto('/income-sources')
    await expect(page.getByRole('heading', { name: 'Fuentes de ingreso', level: 1 })).toBeVisible()
    for (const name of ['Salario', 'Trabajo independiente', 'Intereses', 'Otros ingresos']) {
      await expect(sourceRow(page, name)).toBeVisible()
    }
    await expect(page.getByText('Sin fuente', { exact: true })).toBeVisible()

    // The contract example: Salario $1,000, Intereses $50 and $20 without a Source.
    const salary = await incomeSourceIdOf(page.request, 'salary')
    const interest = await incomeSourceIdOf(page.request, 'interest')
    await createIncome(page.request, { account_id: account.id, amount: '1000.00', date: today, income_source_id: salary })
    await createIncome(page.request, { account_id: account.id, amount: '50.00', date: today, income_source_id: interest })
    await createIncome(page.request, { account_id: account.id, amount: '20.00', date: today, description: 'Venta' })

    await page.reload()
    await expect(page.getByRole('region', { name: 'Total del mes' })).toContainText('$1,070.00')
    await expect(sourceRow(page, 'Salario')).toContainText('$1,000.00')
    await expect(sourceRow(page, 'Intereses')).toContainText('$50.00')
    await expectScreenQuality(page, `income-sources-month-${colorScheme}`)

    // The Panel shows the same Income for the month.
    const dashboard = await page.request.get('/api/dashboard').then((response) => response.json())
    expect(dashboard.income).toBe('1070.00')

    // A new Source is offered when registering an Income.
    await page.getByRole('link', { name: 'Nueva Fuente' }).click()
    await expect(page).toHaveURL(/\/income-sources\/create$/)
    await page.getByLabel('Nombre').fill('Alquiler de cuarto')
    await expectScreenQuality(page, `income-sources-create-${colorScheme}`)
    await page.getByRole('button', { name: 'Crear Fuente' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Creaste' })).toHaveText(
      'Creaste la Fuente de ingreso Alquiler de cuarto.',
    )

    await page.goto('/incomes/create')
    const sourceSelect = page.getByLabel('Fuente de ingreso')
    await expect(sourceSelect).toHaveValue('')
    await expect(sourceSelect.locator('option', { hasText: 'Alquiler de cuarto' })).toHaveCount(1)
    await page.getByLabel('Monto', { exact: true }).fill('300')
    await sourceSelect.selectOption({ label: 'Alquiler de cuarto' })
    await expectScreenQuality(page, `income-sources-income-form-${colorScheme}`)
    await page.getByRole('button', { name: 'Registrar ingreso' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Registraste' })).toBeVisible()

    // Movements filters Incomes by Source, «Sin fuente» included.
    await page.goto('/movements?type=income')
    await openMovementFilters(page)
    const filter = page.getByLabel('Fuente de ingreso')
    await filter.selectOption({ label: 'Sin fuente' })
    await expect(page).toHaveURL(/source=none/)
    await expect(page.getByRole('link', { name: /Editar ingreso$/ })).toHaveCount(1)
    await expect(page.getByRole('link', { name: /^Venta.*Sin fuente.*Editar ingreso$/ })).toBeVisible()
    await filter.selectOption({ label: 'Alquiler de cuarto' })
    await expect(page).toHaveURL(/source=\d+/)
    await expect(page.getByRole('link', { name: /^Alquiler de cuarto.*Editar ingreso$/ })).toBeVisible()
    await expect(page.getByRole('link', { name: /Editar ingreso$/ })).toHaveCount(1)
    await expectScreenQuality(page, `income-sources-movements-filter-${colorScheme}`)
    // Another type lets the Source filter go.
    await page.getByLabel('Tipo').selectOption({ label: 'Gastos' })
    await expect(page.getByLabel('Fuente de ingreso')).toBeHidden()
    await expect(page).not.toHaveURL(/source=/)

    // A Source with Incomes is archived, and its Incomes keep showing it.
    await page.goto('/income-sources')
    await sourceRow(page, 'Alquiler de cuarto').click()
    await page.getByRole('link', { name: 'Archivar esta Fuente' }).click()
    await expect(page).toHaveURL(/\/income-sources\/\d+\/archive$/)
    await expect(page.getByText('se archivará y conservará su historial')).toBeVisible()
    await page.getByRole('button', { name: 'Archivar Fuente' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Archivaste' })).toContainText('Alquiler de cuarto')
    await expect(page.getByRole('heading', { name: 'Archivadas' })).toBeVisible()
    await expect(sourceRow(page, 'Alquiler de cuarto')).toBeHidden()

    await page.goto('/incomes/create')
    await expect(page.getByLabel('Fuente de ingreso').locator('option', { hasText: 'Alquiler de cuarto' })).toHaveCount(0)

    // A Source without Incomes is deleted for good.
    await page.goto('/income-sources')
    await sourceRow(page, 'Trabajo independiente').click()
    await page.getByRole('link', { name: 'Eliminar esta Fuente' }).click()
    await page.getByRole('button', { name: 'Eliminar Fuente' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Eliminaste' })).toHaveText(
      'Eliminaste la Fuente de ingreso Trabajo independiente.',
    )
    await expect(sourceRow(page, 'Trabajo independiente')).toBeHidden()
  })
}

test('the menu reaches the income sources, which move from month to month', async ({ page, isMobile }) => {
  await signUp(page.request)
  await page.goto('/categories')
  const nav = page.getByRole('navigation', { name: 'Secciones' })
  if (isMobile) {
    await nav.getByRole('link', { name: 'Más' }).click()
    await page.getByRole('main').getByRole('link', { name: 'Fuentes de ingreso' }).click()
  } else {
    await nav.getByRole('link', { name: 'Fuentes de ingreso' }).click()
    await expect(nav.getByRole('link', { name: 'Fuentes de ingreso' })).toHaveAttribute('aria-current', 'page')
  }
  await expect(page.getByRole('heading', { name: 'Fuentes de ingreso', level: 1 })).toBeVisible()

  await page.goto('/income-sources?month=2020-01')
  await expect(page.getByText('Enero 2020', { exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Total del mes' })).toContainText('$0.00')
  await page.getByRole('link', { name: 'Mes siguiente' }).click()
  await expect(page.getByText('Febrero 2020', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Mes actual' }).click()
  await expect(page).toHaveURL(/\/income-sources\?month=\d{4}-\d{2}$/)
})
