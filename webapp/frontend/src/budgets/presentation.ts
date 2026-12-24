import { categoryById } from '../categories/catalog'
import { sumAmounts } from '../lib/decimal'
import { formatMoney } from '../lib/money'
import type { Budget, BudgetLine } from './api'
import { t } from '../i18n/t'

export const budgetsBack = { to: '/budgets', label: t('Presupuestos') }

/** The Budgets screen of a month. */
export const budgetsOf = (month: string) => `/budgets?month=${month}`

/** The Categories without a Budget that spent in the month; the rest have nothing to show. */
export const unbudgetedWithSpending = (lines: BudgetLine[]) =>
  lines.filter((line) => line.id === null && line.spent !== '0.00')

/**
 * What a Budget row says besides the Restante: whether it is exceeded, the
 * spending, and what is held back, the carry-over of earlier months apart from
 * the payments reserved in this one.
 */
export function describeBudget(budget: Budget): { title: string; details: string } {
  const reserved = sumAmounts([budget.committed, `-${budget.carriedOver}`])
  const details = [
    budget.exceeded && t('Excedida por {excess}', { excess: formatMoney(budget.remaining.slice(1)) }),
    t('Gastado {spent} de {amount}', { spent: formatMoney(budget.spent), amount: formatMoney(budget.amount) }),
    reserved !== '0.00' && t('Comprometido {reserved}', { reserved: formatMoney(reserved) }),
    budget.carriedOver !== '0.00' && t('Arrastre {carriedOver}', { carriedOver: formatMoney(budget.carriedOver) }),
  ]
  return { title: categoryById(budget.categoryId).name, details: details.filter(Boolean).join(' · ') }
}
