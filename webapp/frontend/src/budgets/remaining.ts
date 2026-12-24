import { todayInPanama } from '../lib/dates'
import { sumAmounts } from '../lib/decimal'
import { formatMoney } from '../lib/money'
import { monthName, monthOf } from '../lib/months'
import type { BudgetMonth } from './api'
import { t } from '../i18n/t'

const lineOf = (month: BudgetMonth, categoryId: number) => month.lines.find((line) => line.categoryId === categoryId)

export type Remaining =
  /** `month` is the month without a Budget, as 2026-11. */
  | { kind: 'no-budget'; month: string }
  | { kind: 'remaining'; before: string; after: string }
  | { kind: 'exceeded'; before: string; excess: string }

const classify = (before: string, after: string): Remaining =>
  after.startsWith('-') ? { kind: 'exceeded', before, excess: after.slice(1) } : { kind: 'remaining', before, after }

/** What is left of the Budget of `categoryId` in the month, as api-service computed it. */
export function remainingNow(month: BudgetMonth, categoryId: number): Remaining {
  const remaining = lineOf(month, categoryId)?.remaining ?? null
  return remaining === null ? { kind: 'no-budget', month: month.month } : classify(remaining, remaining)
}

/** What would be left once `amount` (a decimal string) is spent in `categoryId`. */
export function remainingAfter(month: BudgetMonth, categoryId: number, amount: string): Remaining {
  const remaining = lineOf(month, categoryId)?.remaining ?? null
  return remaining === null
    ? { kind: 'no-budget', month: month.month }
    : classify(remaining, sumAmounts([remaining, `-${amount}`]))
}

/** "este mes" for the current month; "en Noviembre 2026" for any other, which an Expense may be dated in. */
const whenOf = (month: string, currentMonth: string) => (month === currentMonth ? t('este mes') : t('en {month}', { month: monthName(month) }))

/** The line under the Category while the form is open. */
export function previewText(category: string, remaining: Remaining, currentMonth = monthOf(todayInPanama())): string {
  switch (remaining.kind) {
    case 'no-budget':
      return t('{category} no tiene Presupuesto {when}; el gasto se registra igual.', { category, when: whenOf(remaining.month, currentMonth) })
    case 'exceeded':
      return t('{category} quedará excedida por {excess}; el gasto se registra igual.', { category, excess: formatMoney(remaining.excess) })
    case 'remaining':
      return t('Restante en {category}: de {before} a {after}.', { category, before: formatMoney(remaining.before), after: formatMoney(remaining.after) })
  }
}

/** The line of the confirmation once the Expense is saved and the month was read again. */
export function confirmationText(
  category: string,
  remaining: Remaining,
  currentMonth = monthOf(todayInPanama()),
): string {
  switch (remaining.kind) {
    case 'no-budget':
      return t('{category} no tiene Presupuesto {when}.', { category, when: whenOf(remaining.month, currentMonth) })
    case 'exceeded':
      return t('{category} queda excedida por {excess}.', { category, excess: formatMoney(remaining.excess) })
    case 'remaining':
      return t('Restante en {category}: {after}.', { category, after: formatMoney(remaining.after) })
  }
}
