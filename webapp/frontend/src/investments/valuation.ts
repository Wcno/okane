import { fromCents, sumAmounts, toCents } from '../lib/decimal'
import type { Position } from './api'
import type { Return } from './portfolio'

/** Percentage in hundredths, with the same half-away-from-zero rounding as the API. */
export function percentOf(part: bigint, base: bigint): string | null {
  if (base <= 0n) return null
  const magnitude = part < 0n ? -part : part
  const hundredths = (magnitude * 10000n + base / 2n) / base
  return fromCents(part < 0n ? -hundredths : hundredths)
}

export const returnOnCost = (value: string, cost: string): Return => {
  const gain = toCents(value) - toCents(cost)
  return { amount: fromCents(gain), percent: percentOf(gain, toCents(cost)) }
}

/** Prices used by the ledger include manual overrides. A partial market total would understate holdings. */
export function positionTotals(positions: Pick<Position, 'cost' | 'value' | 'marketClose'>[]) {
  const value = sumAmounts(positions.map((position) => position.value))
  const cost = sumAmounts(positions.map((position) => position.cost))
  const closes = positions.flatMap(({ marketClose }) => marketClose ? [marketClose.value] : [])
  return {
    value,
    cost,
    return: returnOnCost(value, cost),
    marketCount: closes.length,
    marketValue: closes.length && closes.length === positions.length ? sumAmounts(closes) : null,
  }
}
