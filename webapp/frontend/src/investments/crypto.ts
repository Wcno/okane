import { sumAmounts, toCents } from '../lib/decimal'
import type { Asset, Position } from './api'
import type { Return } from './portfolio'
import { percentOf, positionTotals, returnOnCost } from './valuation'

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

/** Picks the cryptocurrencies out of the Positions, in the order the API sent them, and adds them up. */
export function cryptoSummary(positions: Position[]): CryptoSummary {
  const crypto = positions.filter((position) => isCrypto(position.asset))
  const allValue = sumAmounts(positions.map(({ value }) => value))
  const totals = positionTotals(crypto)
  const value = toCents(totals.value)

  return {
    holdings: crypto.map((position) => ({
      position,
      return: returnOnCost(position.value, position.cost),
      cryptoPercent: percentOf(toCents(position.value), value),
    })),
    value: totals.value,
    cost: totals.cost,
    return: totals.return,
    portfolioPercent: percentOf(value, toCents(allValue)),
    estimated: crypto.some((position) => position.price.estimated),
  }
}
