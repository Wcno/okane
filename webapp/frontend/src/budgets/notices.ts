import { categoryById } from '../categories/catalog'
import { formatMoney } from '../lib/money'
import { monthName } from '../lib/months'
import type { Budget } from './api'
import { t } from '../i18n/t'

/** What happened to a Budget; the notice says it in Spanish. */
export type BudgetChange = 'created' | 'updated' | 'deleted'

const changeVerbs: Record<BudgetChange, string> = {
  created: t('Creaste'),
  updated: t('Guardaste'),
  deleted: t('Eliminaste'),
}

/** "Creaste un Presupuesto de $300.00 para Alimentación en Noviembre 2026." */
export function budgetNotice(change: BudgetChange, budget: Pick<Budget, 'amount' | 'categoryId' | 'month'>): string {
  const category = categoryById(budget.categoryId).name
  return t('{verb} un Presupuesto de {amount} para {category} en {month}.', { verb: changeVerbs[change], amount: formatMoney(budget.amount), category, month: monthName(budget.month) })
}
