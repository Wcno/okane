import { describe, expect, it } from 'vitest'
import type { Account } from './api'
import type { StatementLine } from './statement'
import { STATEMENT_HEADERS, statementFilename, statementRow, statementSummary } from './statementExport'

const account = (id: number, name: string): Account => ({
  id,
  name,
  type: 'spending',
  openingBalance: '100.00',
  openingDate: '2026-11-01',
  annualInterestRate: null,
  balance: '125.30',
  hasRecords: true,
  archivedAt: null,
})
const current = account(3, 'Banco General')
const accounts = new Map([current, account(4, 'Ahorro')].map((item) => [item.id, item]))

const line = (fields: Partial<StatementLine>): StatementLine => ({
  id: 1,
  kind: 'income',
  recordId: 1,
  date: '2026-11-02',
  description: '',
  amount: '0.00',
  balance: null,
  categoryId: null,
  counterpartAccountId: null,
  asset: null,
  units: null,
  commission: null,
  ...fields,
})

const lines = [
  line({ id: 1, kind: 'income', date: '2026-10-20', amount: '9.99', balance: null }),
  line({ id: 2, kind: 'opening', date: '2026-11-01', amount: '100.00', balance: '100.00' }),
  line({ id: 3, kind: 'income', amount: '40.10', balance: '140.10', description: 'Quincena' }),
  line({ id: 4, kind: 'expense', amount: '-0.20', balance: '139.90', categoryId: 2 }),
  line({ id: 5, kind: 'transfer_out', amount: '-14.60', balance: '125.30', counterpartAccountId: 4 }),
]

describe('statementRow', () => {
  it('writes the Balance after each line as a number, and marks a historical line instead', () => {
    expect(statementRow(lines[3], accounts)).toHaveLength(STATEMENT_HEADERS.length)
    expect(statementRow(lines[3], accounts)).toEqual([
      '2026-11-02', 'Gasto', null, 'Alimentación', null, null, null, null, null, -0.2, 139.9, null,
    ])
    expect(statementRow(lines[4], accounts)).toEqual([
      '2026-11-02', 'Transferencia enviada', null, null, 'Ahorro', null, null, null, null, -14.6, 125.3, null,
    ])
    expect(statementRow(lines[0], accounts)).toEqual([
      '2026-10-20', 'Ingreso', null, null, null, null, null, null, null, 9.99, null, 'Histórico: no suma al Saldo',
    ])
  })

  it('keeps the units and commission of a trade', () => {
    const sale = line({ kind: 'sell', amount: '98.50', balance: '98.50', asset: { symbol: 'AAPL', name: 'Apple Inc' }, units: '0.5', commission: '1.50' })
    expect(statementRow(sale, accounts).slice(5, 10)).toEqual(['AAPL', 'Apple Inc', 0.5, 1.5, 98.5])
  })
})

describe('statementSummary', () => {
  it('adds what came in and went out in cents, apart from the opening and the historical lines', () => {
    expect(statementSummary(current, lines)).toEqual([
      ['Cuenta', 'Banco General'],
      ['Tipo de Cuenta', 'Gastos'],
      ['Fecha del saldo inicial', '2026-11-01'],
      ['Saldo inicial', 100],
      ['Entradas', 40.1],
      ['Salidas', -14.8],
      ['Saldo al final del estado', 125.3],
      ['Saldo actual de la Cuenta', 125.3],
      ['Movimientos', 3],
      ['Movimientos históricos', 1],
      ['Total histórico (fuera del Saldo)', 9.99],
    ])
  })
})

describe('statementFilename', () => {
  it('turns the Account name into a file name without accents or symbols', () => {
    expect(statementFilename({ id: 3, name: 'Ahorro Navideño / BAC' })).toBe('estado-de-cuenta-ahorro-navideno-bac')
    expect(statementFilename({ id: 3, name: '💰' })).toBe('estado-de-cuenta-3')
  })
})
