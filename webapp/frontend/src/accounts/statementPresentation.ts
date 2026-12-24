import { categoryById } from '../categories/catalog'
import { unitsPhrase } from '../investments/presentation'
import { formatDay } from '../lib/dates'
import { formatMoney } from '../lib/money'
import type { Account } from './api'
import type { StatementLine } from './statement'
import { t } from '../i18n/t'

type MovementLine = StatementLine & { kind: Exclude<StatementLine['kind'], 'opening'> }

export const isMovement = (line: StatementLine): line is MovementLine => line.kind !== 'opening'

/** Where a movement's link leads, and what a screen reader hears after its visible text. */
export function lineLink(line: MovementLine): { to: string; action: string } {
  switch (line.kind) {
    case 'income':
      return { to: `/incomes/${line.recordId}/edit`, action: t('Editar ingreso') }
    case 'expense':
      return { to: `/expenses/${line.recordId}/edit`, action: t('Editar gasto') }
    case 'transfer_in':
    case 'transfer_out':
      return { to: `/transfers/${line.recordId}/edit`, action: t('Editar transferencia') }
    case 'buy':
    case 'sell':
    case 'dividend':
      return { to: `/investments/transactions/${line.recordId}/edit`, action: t('Editar transacción') }
  }
}

/** The line that starts the Statement: its date; its Balance is shown after it, like on every line. */
export const describeOpening = (line: StatementLine) => ({
  title: t('Saldo inicial'),
  details: formatDay(line.date),
})

/** "Comisión $1.50": what the broker took, already counted in the line's amount. */
const commissionText = (line: StatementLine) =>
  line.commission && Number(line.commission) > 0 ? t('Comisión {commission}', { commission: formatMoney(line.commission) }) : ''

/** What a movement is called and what is known about it. */
export function describeMovement(
  line: MovementLine,
  accounts: Map<number, Account>,
): { title: string; details: string } {
  const counterpart = accounts.get(line.counterpartAccountId ?? -1)?.name ?? t('otra Cuenta')
  let title: string
  let detail: string
  switch (line.kind) {
    case 'income':
      title = line.description || t('Ingreso')
      detail = line.description && t('Ingreso')
      break
    case 'expense': {
      const category = categoryById(line.categoryId ?? 0).name
      title = line.description || category
      detail = line.description && category
      break
    }
    case 'transfer_in':
      title = line.description || t('Transferencia de {counterpart}', { counterpart })
      detail = line.description && t('De {counterpart}', { counterpart })
      break
    case 'transfer_out':
      title = line.description || t('Transferencia a {counterpart}', { counterpart })
      detail = line.description && t('A {counterpart}', { counterpart })
      break
    case 'buy':
    case 'sell': {
      const symbol = line.asset?.symbol ?? t('un Activo')
      title = line.kind === 'buy' ? t('Compra de {symbol}', { symbol }) : t('Venta de {symbol}', { symbol })
      detail = [line.asset?.name, line.units && unitsPhrase(line.units), commissionText(line)].filter(Boolean).join(' · ')
      break
    }
    case 'dividend':
      title = t('Dividendo de {symbol}', { symbol:  line.asset?.symbol ?? t('un Activo') })
      detail = line.asset?.name ?? ''
      break
  }
  return { title, details: detail }
}
