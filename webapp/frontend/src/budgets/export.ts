import { categoryById } from '../categories/catalog'
import type { ExcelSheet } from '../components/ExcelButton'
import { sumAmounts } from '../lib/decimal'
import { hasBudget, type BudgetLine } from './api'
import { unbudgetedWithSpending } from './presentation'
import { t } from '../i18n/t'

export const BUDGET_HEADERS = [
  t('Mes'),
  t('Categoría'),
  t('Presupuesto'),
  t('Gastado'),
  t('Comprometido del mes'),
  t('Arrastre'),
  t('Restante'),
  t('Estado'),
]

const statusOf = (line: BudgetLine) => (line.id === null ? t('Sin Presupuesto') : line.exceeded ? t('Excedido') : t('Dentro del Presupuesto'))

/**
 * One row of the Budgets sheet. What is held back splits like on screen: the
 * payments reserved in this month apart from the carry-over of earlier ones.
 */
export function budgetRow(line: BudgetLine): (string | number | null)[] {
  return [
    line.month,
    categoryById(line.categoryId).name,
    line.amount === null ? null : Number(line.amount),
    Number(line.spent),
    Number(sumAmounts([line.committed, `-${line.carriedOver}`])),
    Number(line.carriedOver),
    line.remaining === null ? null : Number(line.remaining),
    statusOf(line),
  ]
}

/** The month's totals, the figures the screen shows over its Budgets, and the spending outside them. */
export function budgetSummary(month: string, lines: BudgetLine[]): (string | number)[][] {
  const budgets = lines.filter(hasBudget)
  const unbudgeted = unbudgetedWithSpending(lines)
  const budgetedSpent = sumAmounts(budgets.map((budget) => budget.spent))
  const unbudgetedSpent = sumAmounts(unbudgeted.map((line) => line.spent))
  return [
    [t('Mes'), month],
    [t('Presupuestado'), Number(sumAmounts(budgets.map((budget) => budget.amount)))],
    [t('Gastado en Categorías con Presupuesto'), Number(budgetedSpent)],
    [t('Comprometido'), Number(sumAmounts(budgets.map((budget) => budget.committed)))],
    [t('Restante'), Number(sumAmounts(budgets.map((budget) => budget.remaining)))],
    [t('Gastado sin Presupuesto'), Number(unbudgetedSpent)],
    [t('Total gastado'), Number(sumAmounts([budgetedSpent, unbudgetedSpent]))],
    [t('Presupuestos excedidos'), budgets.filter((budget) => budget.exceeded).length],
  ]
}

/** The lines the screen shows, Budgets first and then the Categories that spent without one, as a workbook. */
export function budgetSheets(month: string, lines: BudgetLine[]): ExcelSheet[] {
  const shown = [...lines.filter(hasBudget), ...unbudgetedWithSpending(lines)]
  return [
    { name: t('Presupuestos'), headers: BUDGET_HEADERS, rows: shown.map(budgetRow) },
    { name: t('Resumen'), headers: [t('Concepto'), t('Valor')], rows: budgetSummary(month, lines) },
  ]
}
