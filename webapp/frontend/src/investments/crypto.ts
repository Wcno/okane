import type { Asset, Position } from './api'
import type { Return } from './portfolio'

/** The asset type the quotes service gives a cryptocurrency (Twelve Data's instrument_type, docs/spec.md). */
const CRYPTO_ASSET_TYPE = 'Digital Currency'

export const isCrypto = (asset: Pick<Asset, 'assetType'>) => asset.assetType === CRYPTO_ASSET_TYPE

/** One cryptocurrency the User holds, with what it gained over its cost and its share of the cryptocurrencies. */
export interface CryptoHolding {
  position: Position
  return: Return
  cryptoPercent: string | null
}

/** The cryptocurrencies among the Positions, added up. Return = value - cost of what is still held. */
export interface CryptoSummary {
  holdings: CryptoHolding[]
  value: string
  cost: string
  return: Return
  /** Share of the value of every Position, stocks included. */
  portfolioPercent: string | null
  /** True when some cryptocurrency price comes from the last transaction. */
  estimated: boolean
}

/** "1,234.56" money from the API as whole cents, so sums stay exact. */
const toCents = (amount: string) => Math.round(Number(amount) * 100)

const fromCents = (cents: number) => {
  const sign = cents < 0 ? '-' : ''
  const magnitude = Math.abs(cents)
  return `${sign}${Math.floor(magnitude / 100)}.${String(magnitude % 100).padStart(2, '0')}`
}

/**
 * `part` as a percentage of `base` with two decimals, rounded half away from zero as
 * api-service rounds; null without a positive base. Integer arithmetic keeps it exact.
 */
function percentOf(part: number, base: number): string | null {
  if (base <= 0) return null
  const scaled = Math.abs(part) * 10000
  let hundredths = Math.floor(scaled / base)
  if (2 * (scaled - hundredths * base) >= base) hundredths += 1
  return fromCents(part < 0 ? -hundredths : hundredths)
}

const returnOf = (valueCents: number, costCents: number): Return => ({
  amount: fromCents(valueCents - costCents),
  percent: percentOf(valueCents - costCents, costCents),
})

/** Picks the cryptocurrencies out of the Positions, in the order the API sent them, and adds them up. */
export function cryptoSummary(positions: Position[]): CryptoSummary {
  const crypto = positions.filter((position) => isCrypto(position.asset))
  const allValue = positions.reduce((sum, position) => sum + toCents(position.value), 0)
  const value = crypto.reduce((sum, position) => sum + toCents(position.value), 0)
  const cost = crypto.reduce((sum, position) => sum + toCents(position.cost), 0)

  return {
    holdings: crypto.map((position) => ({
      position,
      return: returnOf(toCents(position.value), toCents(position.cost)),
      cryptoPercent: percentOf(toCents(position.value), value),
    })),
    value: fromCents(value),
    cost: fromCents(cost),
    return: returnOf(value, cost),
    portfolioPercent: percentOf(value, allValue),
    estimated: crypto.some((position) => position.price.estimated),
  }
}
