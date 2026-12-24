import type { APIRequestContext, APIResponse, Page } from '@playwright/test'
import { expect, test } from './support/qa.js'
import { createAccount, createCategory } from './support/ledger.js'
import { openProfileLinks } from './support/navigation.js'
import { PASSWORD, signUp, uniqueEmail } from './support/session.js'

/**
 * Starts recording, inside the page, every moment one of the markers appears in the
 * document or a dialog opens. A full page load would reset the app's memory, so the
 * tests below only navigate inside the single-page app, as a User sharing a tab would.
 */
async function watchForLeaks(page: Page, markers: string[]) {
  await page.evaluate((watched) => {
    const seen: string[] = []
    ;(window as unknown as { __leaks: string[] }).__leaks = seen
    const check = () => {
      const text = document.body.textContent ?? ''
      for (const marker of watched) if (text.includes(marker) && !seen.includes(marker)) seen.push(marker)
      if (document.querySelector('dialog[open]') && !seen.includes('open dialog')) seen.push('open dialog')
    }
    new MutationObserver(check).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['open'],
    })
  }, markers)
}

const leaks = (page: Page) => page.evaluate(() => (window as unknown as { __leaks: string[] }).__leaks)

/** Signs in through the login form of the same tab, as the next User of a shared device would. */
async function signInAs(page: Page, email: string, destination = /\/dashboard$/) {
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña').fill(PASSWORD)
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page).toHaveURL(destination)
  await expect(page.getByRole('main')).toBeVisible()
}

/** Ends the tab's session in webapp behind the app's back, as an expiry would. */
async function endSessionOnServer(request: APIRequestContext) {
  const { csrf_token: csrfToken } = await (await request.get('/auth/session')).json()
  const response = await request.post('/auth/logout', { headers: { 'X-CSRFToken': csrfToken } })
  expect(response.ok()).toBe(true)
}

/** Registers the next User from a separate cookie jar, so the tab's own session is untouched. */
const registerOther = (request: APIRequestContext) => signUp(request, uniqueEmail())

async function createPrivateAccount(page: Page) {
  await page.goto('/accounts')
  await page.getByRole('link', { name: 'Crear tu primera cuenta' }).click()
  await page.getByLabel('Nombre', { exact: true }).fill('Fondo reservado')
  await page.locator('input[value=savings]').check()
  await page.getByLabel('Saldo inicial', { exact: true }).fill('7654.32')
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Creaste Fondo reservado' })).toContainText('$7,654.32')
  await expect(page.getByRole('listitem').filter({ hasText: 'Fondo reservado' })).toBeVisible()
  const historyState = await page.evaluate(() => JSON.stringify(history.state))
  expect(historyState).not.toContain('Fondo reservado')
  expect(historyState).not.toContain('7,654.32')
}

test('Back after a sign-out cannot replay a financial confirmation from the previous User', async ({
  page, request, isMobile, expectProblemsDuring,
}) => {
  const nextUser = await registerOther(request)
  await signUp(page.request)
  await createPrivateAccount(page)
  await page.getByRole('link', { name: 'Panel' }).first().click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Evolución mensual' })).toBeVisible()
  if (isMobile) await page.getByRole('link', { name: 'Más' }).click()
  await openProfileLinks(page)
  await expectProblemsDuring(/status of 40[01]\b.*\/(auth\/session|api\/)/, async () => {
    await page.getByRole('button', { name: 'Cerrar sesión' }).click()
    await expect(page.getByRole('heading', { name: 'Cerraste tu sesión' })).toBeVisible()
  })
  await page.getByRole('link', { name: 'Iniciar sesión de nuevo' }).click()
  await signInAs(page, nextUser)
  await watchForLeaks(page, ['Fondo reservado', '7,654.32'])
  for (let step = 0; step < 4 && !page.url().endsWith('/accounts'); step++) await page.goBack()
  await expect(page).toHaveURL(/\/accounts$/)
  await expect(page.getByRole('heading', { name: 'Aún no tienes Cuentas' })).toBeVisible()
  expect(await leaks(page)).toEqual([])
})

test('Forward after session expiry keeps old confirmation text out of the new session', async ({
  page, request, expectProblemsDuring,
}) => {
  const nextUser = await registerOther(request)
  await signUp(page.request)
  await createPrivateAccount(page)
  await page.goBack()
  await expect(page).toHaveURL(/\/accounts\/create$/)
  await page.waitForLoadState('networkidle')
  await endSessionOnServer(page.request)
  // Back loads the list, triggering a session check without discarding the forward entries.
  await expectProblemsDuring(/status of 40[13]\b/, async () => {
    await page.goBack()
    await expect(page).toHaveURL(/\/login$/)
  })
  // Another User never inherits the previous User's screen, so the session opens on the Panel.
  await signInAs(page, nextUser)
  await watchForLeaks(page, ['Fondo reservado', '7,654.32'])
  await page.goForward()
  await expect(page).toHaveURL(/\/accounts\/create$/)
  await page.goForward()
  await expect(page).toHaveURL(/\/accounts$/)
  await expect(page.getByRole('heading', { name: 'Aún no tienes Cuentas' })).toBeVisible()
  expect(await leaks(page)).toEqual([])
})

test('the same User signing in again after an expiry goes back to the screen they had open', async ({
  page, expectProblemsDuring,
}) => {
  const email = await signUp(page.request)
  await page.goto('/accounts')
  await page.getByRole('link', { name: 'Crear tu primera cuenta' }).click()
  await expect(page).toHaveURL(/\/accounts\/create$/)
  await page.waitForLoadState('networkidle')
  await endSessionOnServer(page.request)
  await expectProblemsDuring(/status of 40[13]\b/, async () => {
    await page.goBack()
    await expect(page).toHaveURL(/\/login$/)
  })
  await signInAs(page, email, /\/accounts$/)
  await expect(page.getByRole('heading', { name: 'Aún no tienes Cuentas' })).toBeVisible()
})

test('the quick-expense notice of one User never reaches the next User of the tab', async ({
  page,
  request,
  isMobile,
  expectProblemsDuring,
}) => {
  const nextUser = await registerOther(request)
  await signUp(page.request)
  await createAccount(page.request, { name: 'Cuenta reservada', opening_balance: '300.00' })

  await page.goto('/dashboard')
  await page.getByRole('button', { name: 'Registrar gasto' }).click()
  const sheet = page.getByRole('dialog', { name: 'Registrar gasto' })
  await sheet.getByLabel('Monto', { exact: true }).fill('42.17')
  await sheet.getByText('Transporte', { exact: true }).click()
  await sheet.getByRole('button', { name: /Registrar gasto/ }).click()
  const notice = page.getByRole('status').filter({ hasText: 'Gasto de $42.17 registrado.' })
  await expect(notice).toContainText('Saldo de Cuenta reservada: $257.83.')

  // Sign out at once, while the notice is still showing, without leaving the app.
  if (isMobile) await page.getByRole('link', { name: 'Más' }).click()
  await openProfileLinks(page)
  // A read already in flight when the session ends is answered with a 401 or a 400.
  await expectProblemsDuring(/status of 40[01]\b.*\/(auth\/session|api\/)/, async () => {
    // The keyboard reaches the control even where the notice floats over it on a phone.
    await page.getByRole('button', { name: 'Cerrar sesión' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Cerraste tu sesión' })).toBeVisible()
  })

  await watchForLeaks(page, ['$42.17', 'Cuenta reservada'])
  await page.getByRole('link', { name: 'Iniciar sesión de nuevo' }).click()
  await signInAs(page, nextUser)

  await expect(page.getByText(nextUser).first()).toBeAttached()
  expect(await leaks(page)).toEqual([])
})

test('a quick form open when the session expires stays closed for the next User', async ({
  page,
  request,
  expectProblemsDuring,
}) => {
  const nextUser = await registerOther(request)
  await signUp(page.request)
  await createAccount(page.request, { name: 'Cuenta reservada', opening_balance: '300.00' })

  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: 'Evolución mensual' })).toBeVisible()
  // The session ends on the server while the tab is idle; the next read is refused with a 401.
  await endSessionOnServer(page.request)
  await expectProblemsDuring(/status of 40[13]\b/, async () => {
    await page.getByRole('button', { name: 'Registrar gasto' }).click()
    await expect(page).toHaveURL(/\/login$/)
  })

  await watchForLeaks(page, ['Cuenta reservada'])
  await signInAs(page, nextUser)

  await expect(page.getByText(nextUser).first()).toBeAttached()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await leaks(page)).toEqual([])
})

for (const phase of ['initial load', 'reload after a save'] as const) {
  test(`a late catalog response cannot replace the next User's categories during ${phase}`, async ({
    page, request, isMobile, expectedProblems,
  }) => {
    const nextUser = await registerOther(request)
    await createAccount(request)
    await createCategory(request, 'Nueva categoría personal')
    await signUp(page.request)
    const marker = 'Categoría de la sesión anterior'
    if (phase === 'initial load') await createCategory(page.request, marker)
    else {
      await page.goto('/categories/create')
      await page.getByLabel('Nombre').fill(marker)
    }

    // The server has already returned the first User's private list. Deliver it
    // only after the second User has loaded their own list in this same tab.
    const held = Promise.withResolvers<void>()
    const release = Promise.withResolvers<void>()
    const delivered = Promise.withResolvers<void>()
    let previousSession = true
    let firstList: Promise<APIResponse> | undefined
    await page.route('**/api/categories', async (route) => {
      if (!previousSession || route.request().method() !== 'GET') return route.continue()
      // Strict Mode can request the same list twice while mounting.
      firstList ??= route.fetch()
      const body = await (await firstList).json()
      expect(body.results).toContainEqual(expect.objectContaining({ name: marker }))
      held.resolve()
      await release.promise
      await route.fulfill({ json: body })
      delivered.resolve()
    })
    try {
      if (phase === 'initial load') {
        await page.goto('/dashboard')
        await held.promise
        await endSessionOnServer(page.request)
        // The expired session refuses both reads while the catalog request stays in flight.
        expectedProblems.push(/status of 40[13]\b.*\/api\/(accounts|expenses)\b/)
        await page.getByRole('button', { name: 'Registrar gasto' }).click()
        await expect(page).toHaveURL(/\/login$/)
      } else {
        await page.getByRole('button', { name: 'Crear Categoría' }).click()
        await held.promise
        if (isMobile) await page.getByRole('link', { name: 'Más' }).click()
        await openProfileLinks(page)
        await page.getByRole('button', { name: 'Cerrar sesión' }).click()
        await page.getByRole('link', { name: 'Iniciar sesión de nuevo' }).click()
      }
      previousSession = false
      await signInAs(page, nextUser)
      await expect(page.getByRole('heading', { name: 'Evolución mensual' })).toBeVisible()
      release.resolve()
      await delivered.promise
      await page.waitForLoadState('networkidle')
      await expect(page).toHaveURL(/\/dashboard$/)
      await page.getByRole('button', { name: 'Registrar gasto' }).click()
      const sheet = page.getByRole('dialog', { name: 'Registrar gasto' })
      await expect(sheet.getByText('Transporte', { exact: true })).toBeVisible()
      await expect(sheet.getByText(marker, { exact: true })).toHaveCount(0)
      await expect(sheet.getByText('Nueva categoría personal', { exact: true })).toBeVisible()
    } finally {
      release.resolve()
    }
  })
}
