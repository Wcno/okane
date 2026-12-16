import type { Locator, Page } from '@playwright/test'
import { expect, expectScreenQuality, test } from './support/qa.js'
import { createToken } from './support/ledger.js'
import { resetLinkPathFor } from './support/mail.js'
import { PASSWORD, signUp, uniqueEmail } from './support/session.js'
import { openProfileLinks } from './support/navigation.js'

const NEW_PASSWORD = 'staple-battery-horse'

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
}

test('a User who forgot the password gets a link, sets a new one and signs in', async ({ page, request, expectedProblems }) => {
  // Using the link a second time is answered with a 400 that the browser logs.
  expectedProblems.push(/status of 400/)
  const email = await signUp(request)

  await page.goto('/login')
  await page.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click()
  await expect(page.getByRole('heading', { name: 'Recuperar tu contraseña' })).toBeVisible()
  await page.getByLabel('Correo').fill(email)
  await page.getByRole('button', { name: 'Enviar enlace' }).click()
  await expect(page.getByRole('heading', { name: 'Revisa tu correo' })).toBeVisible()
  await expect(page.getByRole('status')).toContainText(email)
  await expectScreenQuality(page, 'password-link-sent')

  const link = await resetLinkPathFor(email)
  await page.goto(link)
  await page.getByLabel('Contraseña nueva').fill(NEW_PASSWORD)
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('status')).toHaveText('Tu contraseña se cambió. Inicia sesión con la nueva.')
  await expectScreenQuality(page, 'password-login-after-reset')
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill(NEW_PASSWORD)
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)

  // The link worked once: opening it again explains it and offers a new one.
  await page.goto(link)
  await page.getByLabel('Contraseña nueva').fill('another-fine-password')
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()
  await expect(page.getByRole('alert')).toHaveText(
    'Este enlace ya no sirve: se usó o caducó. Pide uno nuevo para restablecer tu contraseña.',
  )
  await expectScreenQuality(page, 'password-reset-link-used')
  await page.getByRole('link', { name: 'Pide uno nuevo' }).click()
  await expect(page).toHaveURL(/\/forgot-password$/)
})

test('resetting the password revokes every personal token in the list of integrations', async ({ page, browser }) => {
  const email = await signUp(page.request)
  // The secrets are never printed nor used: calls with a revoked token count against the address's limit.
  const names = ['Hoja de cálculo', 'Script de respaldo']
  await createToken(page.request, names[0], ['finance:read'])
  await createToken(page.request, names[1], ['finance:read', 'movements:create'])
  const tokenRow = (name: string) => page.getByRole('listitem').filter({ hasText: name })

  await page.goto('/settings/integrations')
  for (const name of names) {
    await expect(tokenRow(name)).toBeVisible()
    await expect(tokenRow(name)).not.toContainText('Revocado el')
    await expect(page.getByRole('button', { name: `Revocar token ${name}` })).toBeVisible()
  }

  // The User recovers access from another browser without a session.
  const recovery = await browser.newContext()
  const recoveryPage = await recovery.newPage()
  await recoveryPage.goto('/forgot-password')
  await recoveryPage.getByLabel('Correo').fill(email)
  await recoveryPage.getByRole('button', { name: 'Enviar enlace' }).click()
  await expect(recoveryPage.getByRole('heading', { name: 'Revisa tu correo' })).toBeVisible()
  await recoveryPage.goto(await resetLinkPathFor(email))
  await recoveryPage.getByLabel('Contraseña nueva').fill(NEW_PASSWORD)
  await recoveryPage.getByRole('button', { name: 'Guardar contraseña' }).click()
  await expect(recoveryPage.getByRole('status')).toHaveText('Tu contraseña se cambió. Inicia sesión con la nueva.')
  await recovery.close()

  // Resetting closes every session, this one included.
  await page.goto('/settings/integrations')
  await expect(page).toHaveURL(/\/login/)
  await signIn(page, email, NEW_PASSWORD)
  await expect(page).not.toHaveURL(/\/login/)

  // Every token is listed as revoked and none can be revoked again.
  await page.goto('/settings/integrations')
  for (const name of names) {
    await expect(tokenRow(name)).toContainText('Revocado el')
    await expect(page.getByRole('button', { name: `Revocar token ${name}` })).toHaveCount(0)
  }
  const listed = (await (await page.request.get('/api/settings/tokens')).json()) as
    | { results?: { name: string; revoked_at: string | null }[] }
    | { name: string; revoked_at: string | null }[]
  const tokens = Array.isArray(listed) ? listed : listed.results ?? []
  expect(tokens.map((token) => token.name).sort()).toEqual([...names].sort())
  expect(tokens.filter((token) => !token.revoked_at)).toEqual([])
})

test('a link that was never issued is explained when the password is sent',async ({ page, expectedProblems }) => {
  // The unknown link is answered with a 400 that the browser logs.
  expectedProblems.push(/status of 400/)
  await page.goto('/reset-password/1-abc-def')
  await page.getByLabel('Contraseña nueva').fill(NEW_PASSWORD)
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()

  await expect(page.getByRole('alert')).toContainText('Este enlace ya no sirve')
  await expect(page).toHaveURL(/\/reset-password\//)
  await expectScreenQuality(page, 'password-reset-link-never-issued')
})

test('a short new password is explained before it is sent', async ({ page }) => {
  await page.goto('/reset-password/1-abc-def')
  await page.getByLabel('Contraseña nueva').fill('corta')
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()

  await expect(page.getByText('La contraseña debe tener al menos 10 caracteres. Te faltan 5.')).toBeVisible()
  await expect(page.getByLabel('Contraseña nueva')).toBeFocused()
  await expectScreenQuality(page, 'password-reset-short-password')
})

test('a malformed email is explained before asking for a link', async ({ page }) => {
  await page.goto('/forgot-password')
  await page.getByLabel('Correo').fill('ana.ejemplo.com')
  await page.getByRole('button', { name: 'Enviar enlace' }).click()

  await expect(page.getByText('Escribe tu correo completo, por ejemplo ana@ejemplo.com.')).toBeVisible()
  await expect(page.getByLabel('Correo')).toBeFocused()
  await expectScreenQuality(page, 'password-forgot-malformed-email')
})

test('changing the password asks for the current one and keeps this session', async ({ page, browser, isMobile, expectedProblems }) => {
  // The wrong current password is answered with a 400 that the browser logs.
  expectedProblems.push(/status of 400/)
  const email = await signUp(page.request)
  const otherDevice = await browser.newContext()
  const otherPage = await otherDevice.newPage()
  await signIn(otherPage, email, PASSWORD)
  await expect(otherPage).toHaveURL(/\/dashboard$/)

  await page.goto(isMobile ? '/menu' : '/dashboard')
  await openProfileLinks(page)
  await page.getByRole('link', { name: 'Cambiar contraseña' }).click()
  await expect(page.getByRole('heading', { name: 'Cambiar contraseña' })).toBeVisible()

  await page.getByLabel('Contraseña actual').fill('not-the-password')
  await page.getByLabel('Contraseña nueva').fill(NEW_PASSWORD)
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click()
  await expect(page.getByText('La contraseña actual no coincide. Revísala e inténtalo de nuevo.')).toBeVisible()
  await expect(page.getByLabel('Contraseña actual')).toBeFocused()
  await expectScreenQuality(page, 'password-change-wrong-current')

  await page.getByLabel('Contraseña actual').fill(PASSWORD)
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Tu contraseña se cambió' })).toBeVisible()
  await expectScreenQuality(page, 'password-change-done')

  // This session goes on; the one on the other device ended.
  expect((await page.request.get('/api/accounts')).status()).not.toBe(401)
  await otherPage.goto('/dashboard')
  await expect(otherPage).toHaveURL(/\/login$/)
  await signIn(otherPage, email, NEW_PASSWORD)
  await expect(otherPage).toHaveURL(/\/dashboard$/)
  await otherDevice.close()
})

test('the change password screen needs a session', async ({ page }) => {
  await page.goto('/profile/change-password')

  await expect(page).toHaveURL(/\/login$/)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} theme`, () => {
    test.use({ colorScheme })

    test('/forgot-password meets the screen quality bar and shows focus on every control', async ({ page }) => {
      await page.goto('/forgot-password')
      await expectThemedScreen(page, 'password-forgot', colorScheme)

      await page.keyboard.press('Tab')
      await expectVisibleFocus(page.getByRole('link', { name: 'Okane, ir al Panel' }))
      for (const control of [page.getByLabel('Correo'), page.getByRole('button', { name: 'Enviar enlace' })]) {
        await page.keyboard.press('Tab')
        await expectVisibleFocus(control)
      }
    })

    test('/reset-password meets the screen quality bar and shows focus on every control', async ({ page }) => {
      await page.goto('/reset-password/1-abc-def')
      await expectThemedScreen(page, 'password-reset', colorScheme)

      await page.keyboard.press('Tab')
      await expectVisibleFocus(page.getByRole('link', { name: 'Okane, ir al Panel' }))
      for (const control of [
        page.getByLabel('Contraseña nueva'),
        page.getByRole('button', { name: 'Mostrar contraseña' }),
        page.getByRole('button', { name: 'Guardar contraseña' }),
      ]) {
        await page.keyboard.press('Tab')
        await expectVisibleFocus(control)
      }
    })

    test('/profile/change-password meets the screen quality bar and works with the keyboard alone', async ({ page }) => {
      await signUp(page.request)
      await page.goto('/profile/change-password')
      await expectThemedScreen(page, 'password-change', colorScheme)

      const current = page.getByLabel('Contraseña actual')
      await current.focus()
      await expectVisibleFocus(current)
      await page.keyboard.type(PASSWORD)
      await page.keyboard.press('Tab')
      await expectVisibleFocus(page.getByLabel('Contraseña nueva'))
      await page.keyboard.type(NEW_PASSWORD)
      await page.keyboard.press('Tab')
      await expectVisibleFocus(page.getByRole('button', { name: 'Cambiar contraseña' }))
      await page.keyboard.press('Enter')

      await expect(page.getByRole('status').filter({ hasText: 'Tu contraseña se cambió' })).toBeVisible()
    })
  })
}

async function expectThemedScreen(page: Page, name: string, colorScheme: 'light' | 'dark') {
  await expect(page.getByRole('main')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await expectScreenQuality(page, `${name}-${colorScheme}`)
}

/** Focused, with an outline or a ring (DESIGN.md: buttons use an outline, fields a ring). */
async function expectVisibleFocus(control: Locator) {
  await expect(control).toBeFocused()
  const indicator = await control.evaluate((element) => {
    const style = getComputedStyle(element)
    return { outline: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0, ring: style.boxShadow !== 'none' }
  })
  expect(indicator.outline || indicator.ring).toBe(true)
}
