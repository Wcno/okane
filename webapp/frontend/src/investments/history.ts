import { readJson } from '../lib/http'
import type { TradeKind } from './api'
import { t } from '../i18n/t'

export type Kind = 'crypto' | 'securities'
export type Mark = {
  id: number
  account_id: number
  asset_id: number
  date: string
  type: TradeKind
  symbol: string
  units: string | null
  unit_price: string | null
  gain?: string
  cash_amount: string
  commission: string
}
export type Series = {
  history: Mark[]
  purchases: Mark[]
  points: { date: string; value: string; cash: string; positions_value: string; net_contribution: string }[]
  marks: Mark[]
  estimated: boolean
}
export const names = { buy: t('Compra'), sell: t('Venta'), dividend: t('Dividendo') }
export const ranges = {
  '1D': '1D',
  '1W': '1W',
  '1M': '1M',
  '6M': '6M',
  YTD: 'YTD',
  '1Y': t('1A'),
  '5Y': t('5A'),
  MAX: t('MÁX'),
}

export const choice =
  'shrink-0 rounded-full px-3 min-h-11 text-sm font-semibold hover:bg-surface-2 aria-selected:bg-primary aria-selected:text-on-primary aria-pressed:bg-primary aria-pressed:text-on-primary'

export const shortRange = (range: string) => range === '1D' || range === '1W'
export const chartRange = (requested: string, hasCloses: boolean) =>
  !hasCloses && shortRange(requested) ? '1M' : requested

export function loadSeries(kind: Kind | 'all', range: string) {
  return readJson<Series>('/api/investments/performance/series?kind=' + kind + '&range=' + range, {
    failed: t('No se pudo cargar la evolución.'),
  })
}
