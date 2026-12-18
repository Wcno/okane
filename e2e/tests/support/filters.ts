import type { Page } from '@playwright/test'

export async function openMovementFilters(page: Page) {
  if (page.viewportSize()!.width < 640) {
    await page.getByRole('button', { name: /^Filtros/, expanded: false }).click()
  }
}
