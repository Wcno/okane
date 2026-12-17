import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Account } from '../accounts/api'
import { setSourceCatalog } from '../incomeSources/catalog'
import type { Movement, MovementFilter } from './api'
import { MOVEMENT_HEADERS, exportMovements, filterRows, movementRow, movementTotals } from './export'

const account = (id: number, name: string): Account => ({
  id,
  name,
  type: 'spending',
  openingBalance: '0.00',
  openingDate: '2026-01-01',
  annualInterestRate: null,
  balance: '0.00',
  hasRecords: true,
  archivedAt: null,
})
const accounts = new Map([account(3, 'Corriente'), account(4, 'Bróker')].map((item) => [item.id, item]))

const expense: Movement = {
  type: 'expense',
  id: 5,
  date: '2026-11-04',
  record: { id: 5, date: '2026-11-04', amount: '12.50', accountId: 3, categoryId: 2, description: '=1+1', recurringPaymentOccurrenceId: null },
}
const income: Movement = {
  type: 'income',
  id: 5,
  date: '2026-11-03',
  record: { id: 5, date: '2026-11-03', amount: '40.00', accountId: 3, incomeSourceId: 9, description: '' },
}
const transfer: Movement = {
  type: 'transfer',
  id: 6,
  date: '2026-11-02',
  record: { id: 6, date: '2026-11-02', amount: '15.00', sourceAccountId: 3, destinationAccountId: 4, description: 'Ahorro' },
}
const purchase: Movement = {
  type: 'buy',
  id: 7,
  date: '2026-11-01',
  record: {
    id: 7,
    date: '2026-11-01',
    type: 'buy',
    asset: { id: 1, provider: 'sample', market: 'XNAS', symbol: 'AAPL', name: 'Apple Inc', assetType: 'stock', currency: 'USD' },
    assetId: 1,
    accountId: 4,
    cashAmount: '200.00',
    units: '0.125',
    unitPrice: '1600.00',
    commission: '1.50',
  },
}

const noFilter: MovementFilter = { types: [], accountId: null, from: '', to: '', incomeSource: null }

afterEach(() => {
  setSourceCatalog([])
  vi.unstubAllGlobals()
})

describe('movementRow', () => {
  it('writes every column with numbers for amounts and the user text as text', () => {
    setSourceCatalog([{ id: 9, name: 'Salario', key: 'salary', hasRecords: true, archivedAt: null, monthTotal: '0.00' }])
    expect(movementRow(expense, accounts)).toHaveLength(MOVEMENT_HEADERS.length)
    expect(movementRow(expense, accounts)).toEqual([
      '2026-11-04', 'Gasto', '=1+1', 'Corriente', null, 'Alimentación', null, null, null, null, null, -12.5,
    ])
    expect(movementRow(income, accounts)).toEqual([
      '2026-11-03', 'Ingreso', null, 'Corriente', null, 'Salario', null, null, null, null, null, 40,
    ])
    expect(movementRow(transfer, accounts)).toEqual([
      '2026-11-02', 'Transferencia', 'Ahorro', 'Corriente', 'Bróker', null, null, null, null, null, null, 15,
    ])
  })

  it('takes out of the cash what a purchase cost, its commission included, and keeps its units exact', () => {
    expect(movementRow(purchase, accounts)).toEqual([
      '2026-11-01', 'Compra', null, 'Bróker', null, null, 'AAPL', 'Apple Inc', 0.125, 1600, 1.5, -201.5,
    ])
  })
})

describe('movementTotals', () => {
  it('adds each type in cents and leaves Transfers out of the net', () => {
    const second = { ...expense, id: 8, record: { ...expense.record, id: 8, amount: '0.20' } } as Movement
    const third = { ...expense, id: 9, record: { ...expense.record, id: 9, amount: '0.10' } } as Movement
    expect(movementTotals([second, third, income, transfer])).toEqual([
      ['Gastos', 2, -0.3],
      ['Ingresos', 1, 40],
      ['Transferencias', 1, 15],
      ['Neto sin transferencias', 3, 39.7],
    ])
  })
})

describe('filterRows', () => {
  it('says what the file covers', () => {
    expect(filterRows({ types: ['income'], accountId: 3, from: '2026-11-01', to: '', incomeSource: 'none' }, accounts)).toEqual([
      ['Tipos', 'Ingresos'],
      ['Cuenta', 'Corriente'],
      ['Desde', '2026-11-01'],
      ['Hasta', 'Sin límite'],
      ['Fuente de ingreso', 'Sin fuente'],
    ])
  })
})

describe('exportMovements', () => {
  it('reads every page of the filter, not only the ones on screen', async () => {
    const body = (movement: Movement) => ({
      id: movement.id,
      date: movement.date,
      type: 'expense',
      amount: '1.00',
      account_id: 3,
      description: '',
      category_id: 2,
    })
    const fetchMock = vi.fn().mockImplementation(async (path: string) => {
      const page = new URL(path, 'http://okane.test').searchParams.get('page')
      const answer =
        page === '1'
          ? { results: [body(expense)], total: 2, next_page: 2 }
          : { results: [body(expense), body({ ...expense, id: 11 })], total: 2, next_page: null }
      return new Response(JSON.stringify(answer), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const [sheet] = await exportMovements({ ...noFilter, from: '2026-11-01' }, accounts)

    expect(fetchMock.mock.calls.map(([path]) => path)).toEqual([
      '/api/movements?page_size=50&page=1&from=2026-11-01',
      '/api/movements?page_size=50&page=2&from=2026-11-01',
    ])
    // The line repeated across the pages appears once.
    expect(sheet.rows).toHaveLength(2)
  })
})
