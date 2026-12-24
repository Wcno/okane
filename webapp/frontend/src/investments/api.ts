import { readJson, write, type FieldErrors, type Outcome } from '../lib/http'
import { t } from '../i18n/t'

/** An Asset of the catalog: identified by provider, market and symbol, never by symbol alone. */
export interface Asset {
  id: number
  provider: string
  market: string
  symbol: string
  name: string
  assetType: string
  currency: string
}

export interface AssetSearch {
  assets: Asset[]
  /** False when the quotes service did not answer: only known Assets are listed. */
  catalog: 'sample' | 'twelvedata' | null
  providerAvailable: boolean
}

/** What a Transacción de inversión can be: a purchase, a sale or a Dividend. */
export type TradeKind = 'buy' | 'sell' | 'dividend'

/**
 * What the forms send. A purchase or a sale sends `units`, `unitPrice` and an
 * optional `commission`; a Dividend sends only the `amount` it paid.
 */
export interface TradeInput {
  accountId: number
  assetId: number
  date: string
  units?: string
  unitPrice?: string
  commission?: string
  amount?: string
}

interface RecordedTrade {
  accountId: number
  assetId: number
  date: string
  /** Null in a Dividend, which has no units or price. */
  units: string | null
  unitPrice: string | null
  /** Zero when none was charged; always zero in a Dividend. */
  commission: string
}

export interface Trade extends RecordedTrade {
  id: number
  type: TradeKind
  cashAmount: string
  /** The cash of the Account once this change is in. */
  accountBalance: string
}

/** A recorded purchase or sale as the list and the read-one screen show it, with its Asset. */
export interface Transaction extends RecordedTrade {
  id: number
  type: TradeKind
  cashAmount: string
  asset: Asset
}

export type TradeField = 'accountId' | 'assetId' | 'units' | 'unitPrice' | 'commission' | 'amount' | 'date'
export type TradeErrors = FieldErrors<TradeField>

export interface PositionAccount {
  accountId: number
  accountName: string
  units: string
  cost: string
  averageCost: string
}

/** The price a valuation uses, with the day it is from; one taken from the last transaction is an estimate. */
export interface ReferencePrice {
  value: string
  source: 'manual' | 'provider' | 'last_transaction'
  date: string
  estimated: boolean
}

/** The market close is independent of the price selected for this User. */
export interface MarketClose {
  date: string
  price: string
  value: string
  provider: string
}

/** What the User holds of one Asset, with the Accounts that add up to it. */
export interface Position {
  asset: Asset
  units: string
  cost: string
  averageCost: string
  price: ReferencePrice
  marketClose: MarketClose | null
  canRefresh: boolean
  closeCurrent: boolean
  dayChange?: string | null
  dayChangePercent?: string | null
  value: string
  /** A percentage with two decimals; null when the portfolio has no value to share. */
  portfolioPercent: string | null
  accounts: PositionAccount[]
}

/** Keep equal to QUERY_MAX_LENGTH in api-service/investments/views.py. */
export const ASSET_QUERY_MAX_LENGTH = 60

const SEARCH_FAILED = t('Okane no pudo buscar Activos. Espera un momento e inténtalo de nuevo.')
const POSITIONS_FAILED = t('Okane no pudo consultar tus Posiciones. Espera un momento e inténtalo de nuevo.')
const TRANSACTIONS_FAILED = t('Okane no pudo consultar tus Transacciones de inversión. Espera un momento e inténtalo de nuevo.')
const TRANSACTION_GONE = t('Esta Transacción de inversión ya no existe. Vuelve a la lista para verla al día.')
const ACCOUNT_OR_ASSET_GONE =
  t('La Cuenta o el Activo elegido ya no existe. Vuelve a elegirlos para registrar la operación.')
const TRANSACTION_OR_ACCOUNT_GONE =
  t('No encontramos esta Transacción de inversión o la Cuenta elegida. Vuelve a la lista para ver los datos al día.')

export interface AssetBody {
  id: number
  provider: string
  market: string
  symbol: string
  name: string
  asset_type: string
  currency: string
}

export const toAsset = (body: AssetBody): Asset => ({
  id: body.id,
  provider: body.provider,
  market: body.market,
  symbol: body.symbol,
  name: body.name,
  assetType: body.asset_type,
  currency: body.currency,
})

export async function searchAssets(query: string, kind?: 'crypto' | 'securities'): Promise<AssetSearch> {
  const body = await readJson<{ results: AssetBody[]; provider_available: boolean; catalog: AssetSearch['catalog'] }>(
    `/api/investments/assets/search?q=${encodeURIComponent(query)}${kind ? '&kind=' + kind : ''}`,
    { failed: SEARCH_FAILED },
  )
  return { assets: body.results.map(toAsset), providerAvailable: body.provider_available, catalog: body.catalog ?? null }
}

interface TradeBody {
  id: number
  type: TradeKind
  account_id: number
  asset_id: number
  units: string | null
  unit_price: string | null
  commission: string
  cash_amount: string
  date: string
  account_balance: string
}

interface TransactionBody extends Omit<TradeBody, 'account_balance'> {
  asset: AssetBody
}

const FORM_FIELDS: Record<string, TradeField> = {
  account_id: 'accountId',
  asset_id: 'assetId',
  units: 'units',
  unit_price: 'unitPrice',
  commission: 'commission',
  amount: 'amount',
  date: 'date',
}

/** Only the fields the operation has: api-service refuses the ones a Dividend does not take. */
const tradeBody = (trade: TradeInput) => ({
  account_id: trade.accountId,
  asset_id: trade.assetId,
  date: trade.date,
  ...(trade.units !== undefined && { units: trade.units }),
  ...(trade.unitPrice !== undefined && { unit_price: trade.unitPrice }),
  ...(trade.commission !== undefined && { commission: trade.commission }),
  ...(trade.amount !== undefined && { amount: trade.amount }),
})

const readTrade = async (response: Response): Promise<Trade> => {
  const body: TradeBody = await response.json()
  return {
    id: body.id,
    type: body.type,
    accountId: body.account_id,
    assetId: body.asset_id,
    units: body.units,
    unitPrice: body.unit_price,
    commission: body.commission,
    cashAmount: body.cash_amount,
    date: body.date,
    accountBalance: body.account_balance,
  }
}

export function recordTrade(kind: TradeKind, trade: TradeInput, csrfToken: string): Promise<Outcome<Trade, TradeField>> {
  return write({
    method: 'POST',
    path: `/api/investments/transactions/${kind}`,
    csrfToken,
    body: tradeBody(trade),
    fields: FORM_FIELDS,
    gone: ACCOUNT_OR_ASSET_GONE,
    read: readTrade,
  })
}

/** Corrects a recorded purchase, sale or Dividend; its kind stays as it was recorded. */
export function updateTrade(id: number, trade: TradeInput, csrfToken: string): Promise<Outcome<Trade, TradeField>> {
  return write({
    method: 'PUT',
    path: `/api/investments/transactions/${id}`,
    csrfToken,
    body: tradeBody(trade),
    fields: FORM_FIELDS,
    gone: TRANSACTION_OR_ACCOUNT_GONE,
    read: readTrade,
  })
}

export function deleteTrade(id: number, csrfToken: string): Promise<Outcome<void, TradeField>> {
  return write({
    method: 'DELETE',
    path: `/api/investments/transactions/${id}`,
    csrfToken,
    gone: TRANSACTION_GONE,
    read: async () => undefined,
  })
}

const toTransaction = (body: TransactionBody): Transaction => ({
  id: body.id,
  type: body.type,
  accountId: body.account_id,
  assetId: body.asset_id,
  units: body.units,
  unitPrice: body.unit_price,
  commission: body.commission,
  cashAmount: body.cash_amount,
  date: body.date,
  asset: toAsset(body.asset),
})

/** One Transaction; throws NotFoundError when it is not the User's or no longer exists. */
export async function getTransaction(id: number): Promise<Transaction> {
  return toTransaction(
    await readJson<TransactionBody>(`/api/investments/transactions/${id}`, {
      failed: TRANSACTIONS_FAILED,
      gone: TRANSACTION_GONE,
    }),
  )
}

interface PositionBody {
  asset: AssetBody
  units: string
  cost: string
  average_cost: string
  price: ReferencePrice
  market_close: MarketClose | null
  can_refresh: boolean
  close_current: boolean
  day_change?: string | null
  day_change_percent?: string | null
  value: string
  portfolio_percent: string | null
  accounts: { account_id: number; account_name: string; units: string; cost: string; average_cost: string }[]
}

const POSITIONS_PAGE_SIZE = 200

/** The User's Positions, grouped by Asset; api-service pages them, so the list is read whole. */
export async function listPositions(kind?: 'crypto' | 'securities', account?: number): Promise<Position[]> {
  const positions: Position[] = []
  let page: number | null = 1
  while (page !== null) {
    const body: { results: PositionBody[]; next_page: number | null } = await readJson(
      `/api/investments/positions?page_size=${POSITIONS_PAGE_SIZE}&page=${page}${kind ? '&kind=' + kind : ''}${account ? '&account=' + account : ''}`,
      { failed: POSITIONS_FAILED },
    )
    for (const item of body.results) {
      positions.push({
        asset: toAsset(item.asset),
        units: item.units,
        cost: item.cost,
        averageCost: item.average_cost,
        price: item.price,
        marketClose: item.market_close,
        canRefresh: item.can_refresh,
        closeCurrent: item.close_current,
        dayChange: item.day_change,
        dayChangePercent: item.day_change_percent,
        value: item.value,
        portfolioPercent: item.portfolio_percent,
        accounts: item.accounts.map((account) => ({
          accountId: account.account_id,
          accountName: account.account_name,
          units: account.units,
          cost: account.cost,
          averageCost: account.average_cost,
        })),
      })
    }
    page = body.next_page
  }
  return positions
}
