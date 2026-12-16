import { defineConfig } from '@playwright/test'

// This separate, opt-in check spends provider credits. It never runs in the offline suite.
const origin = new URL(process.env.E2E_MARKET_BASE_URL ?? 'http://127.0.0.1:8197')
if (!['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname)) {
  throw new Error('Use a local test stack for the market check.')
}

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.market.ts',
  workers: 1,
  retries: 0,
  timeout: 90_000,
  use: { baseURL: origin.origin, locale: 'es-PA', timezoneId: 'America/Panama' },
})
