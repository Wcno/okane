import { describe, expect, it } from 'vitest'
import type { BudgetLine } from './api'
import { BUDGET_HEADERS, budgetSheets, budgetSummary } from './export'

const line = (fields: Partial<BudgetLine>): BudgetLine => ({
  id: null,
  categoryId: 1,
  month: '2026-11',
  amount: null,
  spent: '0.00',
  committed: '0.00',
  carriedOver: '0.00',
  remaining: null,
  exceeded: false,
  ...fields,
})

const lines = [
  line({ id: 10, categoryId: 2, amount: '300.00', spent: '120.10', committed: '50.00', carriedOver: '20.00', remaining: '129.90' }),
  line({ id: 11, categoryId: 3, amount: '50.00', spent: '60.00', remaining: '-10.00', exceeded: true }),
  line({ categoryId: 4, spent: '15.20' }),
  // A Category with neither a Budget nor spending is not on screen, nor in the file.
  line({ categoryId: 5 }),
]

describe('budgetSheets', () => {
  it('writes the Budgets and then what was spent without one, as on screen', () => {
    const [sheet] = budgetSheets('2026-11', lines)
    expect(sheet.headers).toEqual(BUDGET_HEADERS)
    expect(sheet.rows).toEqual([
      ['2026-11', 'Alimentación', 300, 120.1, 30, 20, 129.9, 'Dentro del Presupuesto'],
      ['2026-11', 'Transporte', 50, 60, 0, 0, -10, 'Excedido'],
      ['2026-11', 'Servicios', null, 15.2, 0, 0, null, 'Sin Presupuesto'],
    ])
  })
})

describe('budgetSummary', () => {
  it('adds the figures over the Budgets and the spending outside them', () => {
    expect(budgetSummary('2026-11', lines)).toEqual([
      ['Mes', '2026-11'],
      ['Presupuestado', 350],
      ['Gastado en Categorías con Presupuesto', 180.1],
      ['Comprometido', 50],
      ['Restante', 119.9],
      ['Gastado sin Presupuesto', 15.2],
      ['Total gastado', 195.3],
      ['Presupuestos excedidos', 1],
    ])
  })
})
