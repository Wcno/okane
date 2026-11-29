import { formatMoney, moneyColor } from '../lib/money'

/** An inline amount whose color reflects its financial sign. */
export function Money({
  amount,
  signed = false,
  className = '',
}: {
  amount: number | string
  signed?: boolean
  className?: string
}) {
  return <span className={`${className} ${moneyColor(amount)}`}>{formatMoney(amount, { sign: signed })}</span>
}
