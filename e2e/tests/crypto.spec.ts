import type { Page } from '@playwright/test'
import { createAccount, findAsset, recordTrade, setReferencePrice } from './support/ledger.js'
import { expect, expectScreenQuality, test } from './support/qa.js'
import { signUp } from './support/session.js'

const main = (page: Page) => page.getByRole('main')

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the crypto section shows only cryptocurrencies, in ${colorScheme}`, async ({ page }) => {
    // Two screen-quality passes and a trip to the sale form outgrow the default budget on a shared stack.
    test.setTimeout(60_000)
    await page.emulateMedia({ colorScheme })
    await signUp(page.request)

    await page.goto('/investments/crypto')
    await expect(page.getByRole('heading', { name: 'Aún no tienes Posiciones' })).toBeVisible()
    await expectScreenQuality(page, `crypto-empty-${colorScheme}`)

    const broker = await createAccount(page.request, { name: 'Bróker', type: 'investment', opening_balance: '5000.00' })
    const apple = await findAsset(page.request, 'aapl')
    const bitcoin = await findAsset(page.request, 'btc')
    await recordTrade(page.request, 'buy', { account_id: broker.id, asset_id: apple.id, units: '10', unit_price: '50' })
    await recordTrade(page.request, 'buy', { account_id: broker.id, asset_id: bitcoin.id, units: '0.01', unit_price: '60000' })
    // Prices set by hand keep the figures fixed whatever the quotes service answered.
    await setReferencePrice(page.request, apple.id, '50')
    await setReferencePrice(page.request, bitcoin.id, '70000')

    // The section is reached from the Patrimonio group of Menú.
    await page.goto('/menu')
    await main(page).getByRole('link', { name: 'Criptomonedas' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Criptomonedas' })).toBeVisible()

    // $700.00 of the $1,200.00 in Positions, bought for $600.00.
    const value = page.getByRole('region', { name: 'Valor de las posiciones' })
    await expect(value).toContainText('$700.00')
    await expect(value).toContainText('+$100.00')
    await expect(value).toContainText('+16.67 %')
    await expect(value).toContainText('$600.00')
    await expect(main(page)).toContainText('58.33 %')

    const holdings = page.getByRole('region', { name: 'Posiciones', exact:true })
    await expect(holdings).toContainText('BTC/USD')
    await expect(holdings).toContainText('100.00 %')
    await expect(holdings).toContainText('fijado por ti')
    await expect(holdings).not.toContainText('AAPL')
    await expectScreenQuality(page, `crypto-holdings-${colorScheme}`)

    // Selling starts on the cryptocurrency and its only Account.
    const toggle = holdings.getByRole('button', { name:'Detalles de BTC/USD' })
    if (page.viewportSize()!.width < 768) await toggle.click()
    await holdings.getByRole('link', { name: 'Vender BTC/USD' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Registrar venta' })).toBeVisible()
    await expect(main(page)).toContainText('BTC/USD')
  })
}
