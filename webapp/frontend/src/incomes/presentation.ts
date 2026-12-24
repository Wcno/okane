import { findSource, sourceName } from '../incomeSources/catalog'
import { formatDay } from '../lib/dates'
import type { Income } from './api'
import { t } from '../i18n/t'

export const incomesBack = { to: '/incomes', label: t('Ingresos') }

/** Why the screens that register an Income ask for an Account first. */
export const NEEDS_AN_ACCOUNT_FOR_INCOME =
  t('Un ingreso entra a una Cuenta de gastos o de ahorro. Crea la que usas para recibir tu dinero y vuelve aquí.')

/**
 * What an Income is called and what is known about it. The title is its description,
 * else its Income Source, else "Ingreso"; the details always name the Source, «Sin fuente»
 * when it has none, unless the title already does.
 */
export function describeIncome(
  income: Pick<Income, 'description' | 'date' | 'incomeSourceId'>,
  accountName: string | undefined,
  options: { withDate?: boolean } = {},
): { title: string; details: string } {
  const source = sourceName(income.incomeSourceId)
  const title = income.description || (findSource(income.incomeSourceId) ? source : t('Ingreso'))
  const details = [title !== source && source, accountName, options.withDate && formatDay(income.date)]
  return { title, details: details.filter(Boolean).join(' · ') }
}
