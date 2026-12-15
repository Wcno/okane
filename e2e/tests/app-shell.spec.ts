import { expect, expectScreenQuality, test } from './support/qa.js'
import { signUp } from './support/session.js'

const routes = ['/dashboard', '/menu', '/expenses']

test.beforeEach(async ({ page }) => {
  await signUp(page.request)
})

for (const route of routes) {
  test(`${route} renders the Spanish shell and meets the screen quality bar`, async ({ page }) => {
    await page.goto(route)

    await expect(page.locator('html')).toHaveAttribute('lang', 'es')
    await expect(page).toHaveTitle(/Okane/)
    await expect(page.getByRole('main')).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Secciones' }).first()).toBeVisible()
    await expectScreenQuality(page, `shell${route.replaceAll('/', '-')}`)
  })
}

test('navigation keeps the current section visible on related screens', async ({ page, isMobile }) => {
  await page.goto('/expenses')
  const nav = page.getByRole('navigation', { name: 'Secciones' })
  await expect(nav.getByRole('link', { name: 'Movimientos' })).toHaveAttribute('aria-current', 'page')
  await expect(nav.locator('[aria-current]')).toHaveCount(1)

  if (isMobile) {
    await nav.getByRole('link', { name: 'Más' }).click()
    await page.getByRole('main').getByRole('link', { name: 'Categorías' }).click()
    await expect(nav.getByRole('link', { name: 'Más' })).toHaveAttribute('aria-current', 'page')
    await expect(nav.getByRole('button', { name: 'Registrar gasto' })).toHaveCount(0)
  } else {
    const planning = nav.getByRole('button', { name: /Planificación/i })
    const categories = nav.getByRole('link', { name: 'Categorías' })
    await expect(categories).toBeVisible()
    await planning.click()
    await expect(planning).toHaveAttribute('aria-expanded', 'false')
    await expect(categories).toHaveCount(0)
    await page.keyboard.press('Tab')
    await expect(nav.getByRole('button', { name: /Patrimonio/i })).toBeFocused()
    await expect(nav.getByRole('link', { name: 'Cuentas' })).toBeVisible()
    await planning.click()
    await categories.click()
    await expect(categories).toHaveAttribute('aria-current', 'page')
  }
})
