import { describe, expect, it, vi } from 'vitest'

// The language is read once, when the modules load. The setup file loaded some already, so they load again.
vi.hoisted(() => {
  vi.resetModules()
  const values = new Map([['okane:language', 'en']])
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  })
})

import { accountTypeLabels, balanceSentence } from '../accounts/presentation'
import { previewText } from '../budgets/remaining'
import { tradeNotice } from '../investments/presentation'
import { formatDay } from '../lib/dates'
import { dayHeading } from '../lib/dayGroups'
import { monthName, shortMonthName } from '../lib/months'
import { workbookSheets } from '../lib/workbook'
import { movementTypeFilterNames } from '../movements/presentation'
import { shownName, storedName } from './initialNames'
import { language, t, tServer } from './t'

describe('Okane in English', () => {
  it('takes the language this device chose', () => {
    expect(language).toBe('en')
    expect(t('Mostrando {shown} de {total} líneas.', { shown: 5, total: 12 })).toBe('Showing 5 of 12 lines.')
  })

  it('does not read a name that looks like a value as one', () => {
    expect(t('Saldo de {account}: {balance}.', { account: '{balance}', balance: '$1.00' })).toBe('Balance of {balance}: $1.00.')
  })

  it('tells the two uses of «Gastos» apart', () => {
    expect(accountTypeLabels.spending).toBe('Spending')
    expect(movementTypeFilterNames.expense).toBe('Expenses')
  })

  it('writes days and months as English does', () => {
    expect(formatDay('2026-11-01')).toBe('Nov 1, 2026')
    expect(dayHeading('2026-11-16', '2026-11-16')).toBe('Today')
    expect(dayHeading('2026-11-09', '2026-11-16')).toBe('Mon Nov 9')
    expect(monthName('2026-11')).toBe('November 2026')
    expect(shortMonthName('2026-01')).toBe('Jan 26')
  })

  it('builds whole sentences', () => {
    expect(balanceSentence({ name: 'Bank', balance: '-5.00' })).toBe('Balance of Bank: −$5.00. It is now negative.')
    expect(previewText('Food', { kind: 'no-budget', month: '2026-11' }, '2026-12')).toBe(
      'Food has no budget in November 2026; the expense is recorded anyway.',
    )
    expect(
      tradeNotice('updated', { type: 'buy', units: '2.00000000', cashAmount: '200.00', commission: '1.50' }, { symbol: 'AAPL' }, undefined),
    ).toBe('You saved the purchase of 2 units of AAPL for $200.00 plus $1.50 commission.')
  })

  it('names the initial Categories in English without renaming them', () => {
    expect(shownName('food', 'Alimentación')).toBe('Food')
    expect(shownName('food', 'Mi comida')).toBe('Mi comida')
    expect(shownName(null, 'Alimentación')).toBe('Alimentación')
    expect(shownName('other', 'Otros ingresos')).toBe('Other income')
    expect(storedName('food', 'Food')).toBe('Alimentación')
    expect(storedName('food', 'Groceries')).toBe('Groceries')
    expect(storedName(null, 'Food')).toBe('Food')
  })

  it('answers what the server rejected in English, and what it does not know as it came', () => {
    expect(tServer('Elige una de tus Cuentas.')).toBe('Choose one of your accounts.')
    expect(tServer('Un mensaje nuevo.')).toBe('Un mensaje nuevo.')
  })

  it('formats an Excel cell by its column whatever the language', () => {
    const format = (header: string, value: number, concept = '') =>
      workbookSheets([{ name: 'x', headers: [t('Concepto'), header], rows: [[concept, value]] }])[0].data[1][1]
    expect(format(t('Unidades'), 1.5)).toMatchObject({ format: '#,##0.00######' })
    expect(format(t('Costo promedio (USD)'), 1.5)).toMatchObject({ format: '#,##0.00######' })
    expect(format(t('Monto'), 1.5)).toMatchObject({ format: '#,##0.00' })
    expect(format(t('Valor'), 3, t('Movimientos'))).toMatchObject({ format: '0' })
  })
})
