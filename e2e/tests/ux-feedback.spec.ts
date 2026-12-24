import type { Page } from '@playwright/test'
import { expect, test } from './support/qa.js'
import { createAccount } from './support/ledger.js'
import { signUp } from './support/session.js'

/** The shell's button on desktop or the floating one on a phone; both open the quick form. */
const openQuickForm = (page: Page) => page.getByRole('button', { name: 'Registrar gasto' }).click()

const quickSheet = (page: Page) => page.getByRole('dialog', { name: 'Registrar gasto' })

/** A tap on the backdrop: the top-left corner of the viewport lies outside the sheet in every layout. */
const tapBackdrop = (page: Page) => page.mouse.click(5, 5)

test.describe('quick expense sheet guards what was typed', () => {
  test.beforeEach(async ({ page }) => {
    page.on('dialog', (dialog) => {
      throw new Error(`Unexpected browser dialog: ${dialog.message()}`)
    })
    await signUp(page.request)
    await createAccount(page.request, { name: 'Cuenta corriente', opening_balance: '1000.00' })
    await page.goto('/dashboard')
  })

  test('an untouched sheet still closes with Escape and with the backdrop', async ({ page }) => {
    await openQuickForm(page)
    await expect(quickSheet(page).getByLabel('Monto', { exact: true })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(quickSheet(page)).toBeHidden()

    await openQuickForm(page)
    await expect(quickSheet(page).getByLabel('Monto', { exact: true })).toBeFocused()
    await tapBackdrop(page)
    await expect(quickSheet(page)).toBeHidden()
  })

  test('Escape with a typed amount asks before discarding, and keeps the amount', async ({ page }) => {
    await openQuickForm(page)
    const sheet = quickSheet(page)
    await sheet.getByLabel('Monto', { exact: true }).fill('42')
    await page.keyboard.press('Escape')

    await expect(sheet).toBeVisible()
    await expect(sheet.getByText('¿Descartar este gasto? Perderás lo que escribiste.')).toBeVisible()
    await expect(sheet.getByRole('button', { name: 'Seguir editando' })).toBeFocused()

    await sheet.getByRole('button', { name: 'Seguir editando' }).click()
    await expect(sheet.getByText('¿Descartar este gasto?')).toBeHidden()
    await expect(sheet.getByLabel('Monto', { exact: true })).toHaveValue('42')
    await expect(sheet.getByRole('button', { name: /^Registrar gasto/ })).toBeVisible()
  })

  test('a tap on the backdrop with a typed amount asks before discarding', async ({ page }) => {
    await openQuickForm(page)
    const sheet = quickSheet(page)
    await sheet.getByLabel('Monto', { exact: true }).fill('42')
    await tapBackdrop(page)

    await expect(sheet).toBeVisible()
    await sheet.getByRole('button', { name: 'Descartar' }).click()
    await expect(sheet).toBeHidden()

    // Discarded means gone: the next sheet starts empty.
    await openQuickForm(page)
    await expect(quickSheet(page).getByLabel('Monto', { exact: true })).toHaveValue('')
  })

  test('Cancelar still closes at once, without asking', async ({ page }) => {
    await openQuickForm(page)
    const sheet = quickSheet(page)
    await sheet.getByLabel('Monto', { exact: true }).fill('42')
    await sheet.getByRole('button', { name: 'Cancelar' }).click()
    await expect(sheet).toBeHidden()
  })
})

test('a notice waits while the pointer rests on it or the keyboard is inside it', async ({ page }, testInfo) => {
  await page.clock.install()
  await signUp(page.request)
  await createAccount(page.request, { name: 'Cuenta corriente', opening_balance: '1000.00' })
  await page.goto('/dashboard')

  await openQuickForm(page)
  const sheet = quickSheet(page)
  await sheet.getByLabel('Monto', { exact: true }).fill('5')
  await sheet.getByText('Transporte', { exact: true }).click()
  await sheet.getByRole('button', { name: /^Registrar gasto/ }).click()
  await expect(sheet).toBeHidden()

  const notice = page.getByRole('status').filter({ hasText: 'Gasto de $5.00 registrado.' })
  const close = notice.getByRole('button', { name: 'Cerrar aviso' })
  await expect(notice).toBeVisible()

  // A pointer is a desktop affair; the keyboard pause is checked in both layouts.
  if (testInfo.project.name === 'desktop') {
    await notice.hover()
    await page.clock.runFor(10_000)
    await expect(notice).toBeVisible()
    await page.mouse.move(0, 0)
  }

  await close.focus()
  await page.clock.runFor(10_000)
  await expect(notice).toBeVisible()

  // Once neither rests on it, the rest of its time runs out.
  await close.blur()
  await page.clock.runFor(8_000)
  await expect(notice).toBeHidden()
})

test('the Saldo inicial placeholder reads as an example and the field says it is required', async ({ page }) => {
  await signUp(page.request)
  await page.goto('/accounts/create')

  const balance = page.getByLabel('Saldo inicial', { exact: true })
  await expect(balance).toHaveAttribute('placeholder', 'Ej.: 1250.00')
  await expect(balance).toHaveAttribute('aria-required', 'true')
  await expect(balance).toHaveAccessibleDescription(/^Obligatorio/)

  // Left empty, it is still refused as before.
  await page.getByLabel('Nombre', { exact: true }).fill('Sin saldo')
  await page.locator('input[value=spending]').check()
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click()
  await expect(balance).toHaveAttribute('aria-invalid', 'true')
  await expect(page).toHaveURL(/\/accounts\/create$/)
})
