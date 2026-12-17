import type { APIRequestContext, Locator, Page } from '@playwright/test'
import { createAccount, findAsset, recordTrade } from './support/ledger.js'
import { expect, expectScreenQuality, test } from './support/qa.js'
import { signUp } from './support/session.js'

const main = (page: Page) => page.getByRole('main')
const scenario = (page: Page, position: number) => page.getByRole('group', { name: `Escenario ${position}`, exact: true })

async function fill(group: Locator, values: { capital?: string; contribution?: string; months?: string; rate?: string }) {
  if (values.capital !== undefined) await group.getByLabel('Capital inicial').fill(values.capital)
  if (values.contribution !== undefined) await group.getByLabel('Aporte mensual').fill(values.contribution)
  if (values.months !== undefined) await group.getByLabel('Plazo en meses').fill(values.months)
  if (values.rate !== undefined) await group.getByLabel('Tasa anual (%)').fill(values.rate)
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`savings and investment scenarios compare without changing anything in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await signUp(page.request)

    await page.goto('/investments/projection')
    await expect(page.getByRole('heading', { name: 'Aún no tienes una Cuenta para proyectar' })).toBeVisible()
    await expectScreenQuality(page, `projection-empty-${colorScheme}`)

    const savings = await createAccount(page.request, {
      name: 'Colchón',
      type: 'savings',
      opening_balance: '1000.00',
      annual_interest_rate: '0.0425',
    })

    // The savings entry starts from the savings Account with its Balance and the day it is from.
    await page.goto('/savings/projection')
    await expect(page.getByRole('heading', { name: 'Proyección' })).toBeVisible()
    await expect(page.getByLabel('Qué proyectar')).toHaveValue(`account:${savings.id}`)
    const start = page.getByRole('region', { name: 'Punto de partida' })
    await expect(start).toContainText('$1,000.00')
    await expect(start).toContainText('Es el Saldo de la Cuenta al')
    const first = scenario(page, 1)
    await expect(first.getByLabel('Aporte mensual')).toHaveValue('0')
    await expect(first.getByLabel('Plazo en meses')).toHaveValue('12')
    await expect(first.getByLabel('Tasa anual (%)')).toHaveValue('4.25')
    await expect(first.getByLabel('Capital inicial')).toHaveValue('')
    await expect(page.getByRole('region', { name: 'Escenario 1: 12 meses' })).toContainText('$1,043.34')
    await expectScreenQuality(page, `projection-defaults-${colorScheme}`)

    // The spec's example: $1,000 at 12% for one month with $100 at the close ends in $1,110.
    await fill(first, { contribution: '100', months: '1', rate: '12' })
    await main(page).getByRole('button', { name: 'Proyectar' }).click()
    const result = page.getByRole('region', { name: 'Escenario 1: 1 mes' })
    await expect(result).toContainText('$1,100.00')
    await expect(result).toContainText('$1,110.00')
    await expect(result).toContainText('+$10.00')
    await expect(result).toContainText('Ganancia')

    // A custom rate can be restored to the saved rate.
    await expect(first.getByLabel('Tasa anual (%)')).toHaveValue('12')
    await first.getByRole('button', { name: 'Usar tasa guardada (4.25 %)' }).click()
    await expect(first.getByLabel('Tasa anual (%)')).toHaveValue('4.25')

    // A second scenario compares beside the first; the chart and the table show both.
    await main(page).getByRole('button', { name: 'Agregar escenario' }).click()
    const second = scenario(page, 2)
    await fill(second, { capital: '500', contribution: '50', months: '6', rate: '0' })
    await first.getByLabel('Tasa anual (%)').fill('12')
    await main(page).getByRole('button', { name: 'Proyectar' }).click()
    await expect(page.getByRole('region', { name: 'Escenario 2: 6 meses' })).toContainText('$800.00')
    const evolution = page.getByRole('region', { name: 'Evolución mensual' })
    await expect(evolution.getByRole('img')).toBeVisible()
    await evolution.getByText('Ver la tabla mensual').click()
    await expect(evolution.getByRole('table')).toContainText('$1,110.00')
    // The table scrolls inside its card and keeps the month column in view.
    const tableBox = evolution.getByRole('region', { name: 'Tabla mensual de la proyección' })
    await tableBox.evaluate((element) => (element.scrollLeft = element.scrollWidth))
    await expect(evolution.getByRole('columnheader', { name: 'Mes' })).toBeInViewport()
    await tableBox.evaluate((element) => (element.scrollLeft = 0))
    await expectScreenQuality(page, `projection-two-scenarios-${colorScheme}`)

    // Savings take no negative rate: the screen says so and nothing is calculated.
    await fill(second, { rate: '-1' })
    await main(page).getByRole('button', { name: 'Proyectar' }).click()
    await expect(second).toContainText('La tasa de una Cuenta de ahorro es cero o mayor.')
    await expectScreenQuality(page, `projection-rate-error-${colorScheme}`)

    // Nothing was recorded: the Balance of the Account is the one it had.
    await page.goto('/accounts')
    await expect(main(page)).toContainText('$1,000.00')
    await expect(main(page)).not.toContainText('$1,110.00')
  })

  test(`the investment entry projects the portfolio and accepts a loss in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await signUp(page.request)
    const broker = await createAccount(page.request, { name: 'Bróker', type: 'investment', opening_balance: '1000.00' })
    const asset = await findAsset(page.request, 'aapl')
    await recordTrade(page.request, 'buy', { account_id: broker.id, asset_id: asset.id, units: '10', unit_price: '50' })

    await page.goto('/investments/projection')
    await expect(page.getByLabel('Qué proyectar')).toHaveValue('portfolio')
    // Both entries keep the Proyección item of the sidebar highlighted; a phone has no sidebar.
    if ((page.viewportSize()?.width ?? 0) >= 1024) {
      await expect(page.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name: 'Proyección' })).toHaveAttribute('aria-current', 'page')
    }
    // The main action is on screen without scrolling, even at 390px.
    await expect(main(page).getByRole('button', { name: 'Proyectar' })).toBeInViewport()
    const start = page.getByRole('region', { name: 'Punto de partida' })
    await expect(start).toContainText('$1,000.00')
    await expect(start).toContainText('Posiciones, valoradas con tus Precios de referencia')
    await expect(start).toContainText('Algunos precios son estimados')

    const first = scenario(page, 1)
    await fill(first, { capital: '1000', contribution: '100', months: '1', rate: '-12' })
    await main(page).getByRole('button', { name: 'Proyectar' }).click()
    const result = page.getByRole('region', { name: 'Escenario 1: 1 mes' })
    await expect(result).toContainText('$1,090.00')
    await expect(result).toContainText('−$10.00')
    await expect(result).toContainText('Pérdida')
    await expectScreenQuality(page, `projection-loss-${colorScheme}`)

    // The limit of an investment is -1200%; the screen refuses it before asking.
    await fill(first, { rate: '-1200' })
    await main(page).getByRole('button', { name: 'Proyectar' }).click()
    await expect(first).toContainText('Una inversión admite una tasa mayor que -1200 % anual.')
  })
}

/** The value shown under a figure label of a result card, e.g. "Capital final". */
const figure = (region: Locator, label: string) =>
  region.getByRole('term').filter({ hasText: new RegExp(`^${label}$`) }).locator('xpath=following-sibling::dd[1]')

/** One row of the monthly table, by the month in its row header. */
const monthRow = (evolution: Locator, month: number) =>
  evolution.getByRole('row').filter({ has: evolution.page().getByRole('rowheader', { name: String(month), exact: true }) })

async function csrfToken(request: APIRequestContext) {
  return ((await (await request.get('/auth/session')).json()) as { csrf_token: string }).csrf_token
}

interface ScenarioBody {
  initial_capital: string | null
  monthly_contribution: string
  months: number
  annual_rate: string
}

interface ProjectedScenario {
  contributed: string
  final_capital: string
  result: string
  series: { month: number; capital: string; contributed: string }[]
}

async function project(request: APIRequestContext, accountId: number, scenarios: ScenarioBody[]) {
  return request.post('/api/investments/projection', {
    data: { selection: { kind: 'account', account_id: accountId }, scenarios },
    headers: { 'X-CSRFToken': await csrfToken(request) },
  })
}

// The same capital and contributions at 0%, 12% and 24% a year for two months:
// month 1 ends at 1,100.00 / 1,110.00 / 1,120.00 and month 2 at 1,200.00 / 1,221.10 / 1,242.40.
const COMPARED = [
  { rate: '0', ratio: '0', month1: '1100.00', final: '1200.00', result: '0.00', shown: ['$1,200.00', '$0.00', 'Sin cambio'] },
  { rate: '12', ratio: '0.12', month1: '1110.00', final: '1221.10', result: '21.10', shown: ['$1,221.10', '+$21.10', 'Ganancia'] },
  { rate: '24', ratio: '0.24', month1: '1120.00', final: '1242.40', result: '42.40', shown: ['$1,242.40', '+$42.40', 'Ganancia'] },
]

test('three scenarios compare with coherent figures and no fourth one is offered', async ({ page }) => {
  await signUp(page.request)
  const savings = await createAccount(page.request, { name: 'Colchón', type: 'savings', opening_balance: '1000.00' })

  await page.goto('/savings/projection')
  await expect(page.getByLabel('Qué proyectar')).toHaveValue(`account:${savings.id}`)
  const add = main(page).getByRole('button', { name: 'Agregar escenario' })
  await add.click()
  await add.click()

  // Three is the limit: the third scenario hides the button and no fourth group exists.
  await expect(scenario(page, 3)).toBeVisible()
  await expect(add).toHaveCount(0)
  await expect(scenario(page, 4)).toHaveCount(0)

  // The first scenario leaves the capital empty, so it starts from the Balance of the Account.
  await fill(scenario(page, 1), { contribution: '100', months: '2', rate: '0' })
  await fill(scenario(page, 2), { capital: '1000', contribution: '100', months: '2', rate: '12' })
  await fill(scenario(page, 3), { capital: '1000', contribution: '100', months: '2', rate: '24' })
  await main(page).getByRole('button', { name: 'Proyectar' }).click()

  for (const [position, expected] of COMPARED.entries()) {
    const result = page.getByRole('region', { name: `Escenario ${position + 1}: 2 meses` })
    const [finalCapital, outcome, word] = expected.shown
    // Equal contributions, so the final capital only grows with the rate and the result is the difference.
    await expect(figure(result, 'Capital aportado')).toHaveText('$1,200.00')
    await expect(figure(result, 'Capital final')).toHaveText(finalCapital)
    await expect(figure(result, 'Resultado')).toHaveText(outcome)
    await expect(result).toContainText(word)
    await expect(result).toContainText(`Con tasa anual ${expected.rate} %`)
  }

  // The chart and the monthly table carry the same figures as the cards.
  const evolution = page.getByRole('region', { name: 'Evolución mensual' })
  await expect(evolution.getByRole('img')).toHaveAccessibleName(
    'Capital proyectado a 2 meses: Escenario 1 termina en $1,200.00; Escenario 2 termina en $1,221.10; Escenario 3 termina en $1,242.40.',
  )
  await expect(evolution.getByRole('list', { name: 'Escenarios del gráfico' }).getByRole('listitem')).toHaveText(['Escenario 1', 'Escenario 2', 'Escenario 3'])
  await evolution.getByText('Ver la tabla mensual').click()
  await expect(evolution.getByRole('columnheader')).toHaveCount(4)
  await expect(monthRow(evolution, 1).getByRole('cell')).toHaveText(['$1,100.00($1,100.00)', '$1,110.00($1,100.00)', '$1,120.00($1,100.00)'])
  await expect(monthRow(evolution, 2).getByRole('cell')).toHaveText(['$1,200.00($1,200.00)', '$1,221.10($1,200.00)', '$1,242.40($1,200.00)'])
  await expect(monthRow(evolution, 3)).toHaveCount(0)

  // Removing one scenario offers the button again.
  await scenario(page, 2).getByRole('button', { name: 'Quitar Escenario 2' }).click()
  await expect(scenario(page, 3)).toHaveCount(0)
  await expect(add).toBeVisible()

  // Nothing was recorded.
  await page.goto('/accounts')
  await expect(main(page)).toContainText('$1,000.00')
  await expect(main(page)).not.toContainText('$1,242.40')
})

test('the term stops at 600 months and a result past the largest amount is refused', async ({ page, expectedProblems }) => {
  // The result past the largest amount is answered with a 400 that the browser logs.
  expectedProblems.push(/status of 400/)
  await signUp(page.request)
  await createAccount(page.request, { name: 'Colchón', type: 'savings', opening_balance: '1000.00' })
  await page.goto('/savings/projection')
  const first = scenario(page, 1)
  const project = main(page).getByRole('button', { name: 'Proyectar' })

  // One month past the term, and zero months, are refused before asking.
  for (const months of ['601', '0']) {
    await fill(first, { months })
    await project.click()
    await expect(first).toContainText('Escribe el plazo en meses, un número entero de 1 a 600.')
    await expect(page.getByRole('region', { name: `Escenario 1: ${months} meses` })).toHaveCount(0)
  }
  // Only the default projection shown on arrival remains.
  await expect(page.getByRole('region', { name: 'Escenario 1: 12 meses' })).toBeVisible()

  // The longest term is accepted and the table has one row per month.
  await fill(first, { contribution: '1', months: '600', rate: '0' })
  await project.click()
  const longest = page.getByRole('region', { name: 'Escenario 1: 600 meses' })
  await expect(figure(longest, 'Capital aportado')).toHaveText('$1,600.00')
  await expect(figure(longest, 'Capital final')).toHaveText('$1,600.00')
  const evolution = page.getByRole('region', { name: 'Evolución mensual' })
  await evolution.getByText('Ver la tabla mensual').click()
  await expect(evolution.locator('tbody tr')).toHaveCount(600)
  await expect(monthRow(evolution, 600).getByRole('cell')).toHaveText(['$1,600.00($1,600.00)'])

  // A result that reaches the largest amount is shown; one cent more is refused by the server.
  await fill(first, { capital: '999999999999.98', contribution: '0.01', months: '1', rate: '0' })
  await project.click()
  await expect(figure(page.getByRole('region', { name: 'Escenario 1: 1 mes' }), 'Capital final')).toHaveText('$999,999,999,999.99')
  await fill(first, { capital: '999999999999.99' })
  await project.click()
  await expect(main(page).getByRole('alert')).toContainText('Con estos supuestos el resultado es demasiado grande. Reduce el plazo o la tasa.')
})

test('the projection API compares up to three scenarios and checks each limit on its own', async ({ page }) => {
  await signUp(page.request)
  const savings = await createAccount(page.request, { name: 'Colchón', type: 'savings', opening_balance: '1000.00' })
  const scenarioAt = (ratio: string, months = 2): ScenarioBody => ({ initial_capital: null, monthly_contribution: '100.00', months, annual_rate: ratio })

  // Three scenarios: the same contributions, a final capital that grows with the rate, and a series that ends on it.
  const compared = await project(page.request, savings.id, COMPARED.map(({ ratio }) => scenarioAt(ratio)))
  expect(compared.status()).toBe(200)
  const body = (await compared.json()) as { scenarios: ProjectedScenario[] }
  expect(body.scenarios).toHaveLength(3)
  for (const [position, expected] of COMPARED.entries()) {
    const projected = body.scenarios[position]
    expect(projected.contributed).toBe('1200.00')
    expect(projected.final_capital).toBe(expected.final)
    expect(projected.result).toBe(expected.result)
    expect((Number(projected.final_capital) - Number(projected.contributed)).toFixed(2)).toBe(projected.result)
    expect(projected.series).toEqual([
      { month: 1, capital: expected.month1, contributed: '1100.00' },
      { month: 2, capital: expected.final, contributed: '1200.00' },
    ])
  }

  // A fourth scenario is refused as a whole.
  const four = await project(page.request, savings.id, [...COMPARED.map(({ ratio }) => scenarioAt(ratio)), scenarioAt('0.36')])
  expect(four.status()).toBe(400)
  expect(JSON.stringify(await four.json())).toContain('Compara de uno a tres escenarios.')

  // The term: 600 months is accepted, 601 and 0 are refused for that scenario.
  const longest = await project(page.request, savings.id, [scenarioAt('0', 600)])
  expect(longest.status()).toBe(200)
  const longestScenario = ((await longest.json()) as { scenarios: ProjectedScenario[] }).scenarios[0]
  expect(longestScenario.series).toHaveLength(600)
  expect(longestScenario.final_capital).toBe('61000.00')
  for (const months of [601, 0]) {
    const refused = await project(page.request, savings.id, [scenarioAt('0'), scenarioAt('0', months)])
    expect(refused.status()).toBe(400)
    expect(JSON.stringify(await refused.json())).toContain('Escribe el plazo en meses, un número entero de 1 a 600.')
  }

  // The result: exactly the largest amount is accepted, one cent more is refused.
  const largest = { initial_capital: '999999999999.98', monthly_contribution: '0.01', months: 1, annual_rate: '0' }
  const atLimit = await project(page.request, savings.id, [largest])
  expect(atLimit.status()).toBe(200)
  expect(((await atLimit.json()) as { scenarios: ProjectedScenario[] }).scenarios[0].final_capital).toBe('999999999999.99')
  const pastLimit = await project(page.request, savings.id, [{ ...largest, initial_capital: '999999999999.99' }])
  expect(pastLimit.status()).toBe(400)
  expect(JSON.stringify(await pastLimit.json())).toContain('Con estos supuestos el resultado es demasiado grande.')

  // A savings Account takes no negative rate, and nothing changed its Balance.
  const negative = await project(page.request, savings.id, [scenarioAt('-0.01')])
  expect(negative.status()).toBe(400)
  expect(JSON.stringify(await negative.json())).toContain('La tasa de una Cuenta de ahorro es cero o mayor.')
  const accounts = (await (await page.request.get('/api/accounts')).json()) as { results?: { id: number; balance: string }[] } | { id: number; balance: string }[]
  const listed = Array.isArray(accounts) ? accounts : accounts.results ?? []
  expect(listed.find((account) => account.id === savings.id)?.balance).toBe('1000.00')
})
