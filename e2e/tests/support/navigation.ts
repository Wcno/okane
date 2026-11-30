import type { Page } from '@playwright/test'

/**
 * On a PC the profile links and "Cerrar sesión" sit in the popover under the email at
 * the foot of the sidebar (#75): open it. A phone lists them on Menú, so nothing opens there.
 */
export async function openProfileLinks(page: Page) {
  await page.getByRole('main').waitFor()
  const toggle = page.getByRole('complementary').getByRole('button', { name: /^Sesión iniciada como/ })
  if (!(await toggle.isVisible())) return
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click()
}
