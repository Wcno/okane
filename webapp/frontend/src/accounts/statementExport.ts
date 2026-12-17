import { categoryById } from '../categories/catalog'
import type { ExcelSheet } from '../components/ExcelButton'
import { allPages } from '../lib/allPages'
import { sumAmounts } from '../lib/decimal'
import type { Account } from './api'
import { listStatement, type StatementLine, type StatementLineKind } from './statement'

const kindNames: Record<StatementLineKind, string> = {
  opening: 'Saldo inicial',
  income: 'Ingreso',
  expense: 'Gasto',
  transfer_in: 'Transferencia recibida',
  transfer_out: 'Transferencia enviada',
  buy: 'Compra',
  sell: 'Venta',
  dividend: 'Dividendo',
}

const accountTypeNames: Record<Account['type'], string> = {
  spending: 'Gastos',
  savings: 'Ahorro',
  investment: 'Inversión',
}

export const STATEMENT_HEADERS = [
  'Fecha',
  'Tipo',
  'Descripción',
  'Categoría',
  'Cuenta relacionada',
  'Activo',
  'Nombre del Activo',
  'Unidades',
  'Comisión',
  'Monto',
  'Saldo',
  'Nota',
]

const numberOrNull = (value: string | null) => (value === null ? null : Number(value))

/** One row of the Statement sheet, in the order of STATEMENT_HEADERS. */
export function statementRow(line: StatementLine, accounts: Map<number, Account>): (string | number | null)[] {
  const counterpart =
    line.counterpartAccountId === null
      ? null
      : (accounts.get(line.counterpartAccountId)?.name ?? `Cuenta ${line.counterpartAccountId}`)
  return [
    line.date,
    kindNames[line.kind],
    line.description || null,
    line.kind === 'expense' && line.categoryId !== null ? categoryById(line.categoryId).name : null,
    counterpart,
    line.asset?.symbol ?? null,
    line.asset?.name ?? null,
    numberOrNull(line.units),
    numberOrNull(line.commission),
    Number(line.amount),
    numberOrNull(line.balance),
    // A line dated before the opening already sits inside the opening Balance.
    line.balance === null ? 'Histórico: no suma al Saldo' : null,
  ]
}

/** What the Statement adds up to; historical lines are counted apart, because the opening Balance already holds them. */
export function statementSummary(account: Account, lines: StatementLine[]): (string | number | null)[][] {
  const movements = lines.filter((line) => line.kind !== 'opening' && line.balance !== null)
  const historical = lines.filter((line) => line.kind !== 'opening' && line.balance === null)
  const inflows = movements.filter((line) => !line.amount.startsWith('-')).map((line) => line.amount)
  const outflows = movements.filter((line) => line.amount.startsWith('-')).map((line) => line.amount)
  const last = [...lines].reverse().find((line) => line.balance !== null)
  return [
    ['Cuenta', account.name],
    ['Tipo de Cuenta', accountTypeNames[account.type]],
    ['Fecha del saldo inicial', account.openingDate],
    ['Saldo inicial', Number(account.openingBalance)],
    ['Entradas', Number(sumAmounts(inflows))],
    ['Salidas', Number(sumAmounts(outflows))],
    ['Saldo al final del estado', last ? Number(last.balance) : null],
    ['Saldo actual de la Cuenta', Number(account.balance)],
    ['Movimientos', movements.length],
    ['Movimientos históricos', historical.length],
    ['Total histórico (fuera del Saldo)', Number(sumAmounts(historical.map((line) => line.amount)))],
  ]
}

export function statementSheets(account: Account, lines: StatementLine[], accounts: Map<number, Account>): ExcelSheet[] {
  return [
    { name: 'Estado de cuenta', headers: STATEMENT_HEADERS, rows: lines.map((line) => statementRow(line, accounts)) },
    { name: 'Resumen', headers: ['Concepto', 'Valor'], rows: statementSummary(account, lines) },
  ]
}

/** Every line of an Account's Statement, every page of it, oldest first, as the sheets of a workbook. */
export async function exportStatement(account: Account, accounts: Map<number, Account>): Promise<ExcelSheet[]> {
  const lines = await allPages((page) => listStatement(account.id, page), (line) => line.id)
  return statementSheets(account, lines, accounts)
}

/** "estado-de-cuenta-banco-general": the Account's name as a file name, without accents or symbols. */
export function statementFilename(account: Pick<Account, 'id' | 'name'>): string {
  const slug = account.name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return `estado-de-cuenta-${slug || account.id}`
}
