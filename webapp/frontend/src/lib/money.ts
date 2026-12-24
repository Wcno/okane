import { amountsHidden, HIDDEN_AMOUNT } from './amountVisibility'

const formatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const MINUS = '−'

/** Semantic text color for a balance, result or directed cash movement. A hidden amount keeps its sign to itself. */
export function moneyColor(amount: number | string, neutral = ''): string {
  if (amountsHidden()) return neutral
  const value = Number(amount)
  return value > 0 ? 'text-good' : value < 0 ? 'text-critical' : neutral
}

/** Split an amount into sign, integer part and cents for large number layouts. */
export const moneyParts = (amount: number | string) => {
  if (typeof amount === 'string') {
    const [whole, fraction = '00'] = amount.replace(/^-/, '').split('.')
    const integer = new Intl.NumberFormat('en-US').format(BigInt(whole))
    return { sign: Number(amount) < 0 ? MINUS : '', integer, cents: fraction.padEnd(2, '0') }
  }
  const [integer, cents] = formatter.format(Math.abs(amount)).split('.')
  return { sign: amount < 0 ? MINUS : '', integer, cents }
}

/** Formats $1,284.60 or a negative amount; sign: true also prefixes positive amounts with +. $•••• while amounts are hidden. */
export const formatMoney = (amount: number | string, options: { sign?: boolean } = {}) => {
  if (amountsHidden()) return HIDDEN_AMOUNT
  const { sign, integer, cents } = moneyParts(amount)
  const prefix = sign || (options.sign && Number(amount) > 0 ? '+' : '')
  return `${prefix}$${integer}.${cents}`
}

/** Compact thousands for chart axes, such as $9K and $12K. */
export const formatCompactMoney = (amount: number) =>
  amountsHidden() ? HIDDEN_AMOUNT : `$${Math.round(amount / 1000)}K`
