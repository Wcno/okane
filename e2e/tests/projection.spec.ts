import type { APIRequestContext } from '@playwright/test'
import { createAccount } from './support/ledger.js'
import { expect, test } from './support/qa.js'
import { signUp } from './support/session.js'

// The interface no longer offers Proyección: old links land on Cuentas or Inversiones
// and the menu has no entry for it. The API keeps answering for compatibility.
for (const [old, destination, heading] of [
  ['/savings/projection', '/accounts', 'Cuentas'],
  ['/investments/projection', '/investments/dashboard', 'Inversiones'],
] as const) {
  test(`the old ${old} link opens ${destination}`, async ({ page }) => {
    await signUp(page.request)
    await page.goto(old)
    await expect(page).toHaveURL(new RegExp(`${destination}$`))
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Proyección' })).toHaveCount(0)
  })
}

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
