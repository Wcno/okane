import { describe, expect, it } from 'vitest'
import type { Projection } from './projection'
import { projectionSheets } from './projectionExport'

const projection: Projection = {
  source: {
    kind: 'account',
    account: { id: 2, name: 'Ahorro', type: 'savings' },
    value: '1000.00',
    asOf: '2026-12-16',
    basis: 'balance',
    estimated: false,
    savedAnnualRate: '0.042500',
  },
  scenarios: [
    {
      initialCapital: '1000.00',
      monthlyContribution: '100.00',
      months: 2,
      annualRate: '0.042500',
      contributed: '1200.00',
      finalCapital: '1207.10',
      result: '7.10',
      series: [
        { month: 1, capital: '1103.54', contributed: '1100.00' },
        { month: 2, capital: '1207.10', contributed: '1200.00' },
      ],
    },
    {
      initialCapital: '0.00',
      monthlyContribution: '50.00',
      months: 1,
      annualRate: '0.12',
      contributed: '50.00',
      finalCapital: '50.00',
      result: '0.00',
      series: [{ month: 1, capital: '50.00', contributed: '50.00' }],
    },
  ],
}

describe('projectionSheets', () => {
  it('writes each scenario with its rate as a percentage', () => {
    const [scenarios] = projectionSheets(projection)
    expect(scenarios.rows).toEqual([
      ['Escenario 1', 1000, 100, 2, 4.25, 1200, 1207.1, 7.1],
      ['Escenario 2', 0, 50, 1, 12, 50, 50, 0],
    ])
  })

  it('writes the monthly table, empty where a shorter scenario has ended', () => {
    const [, monthly] = projectionSheets(projection)
    expect(monthly.headers).toEqual(['Mes', 'Escenario 1: capital', 'Escenario 1: aportado', 'Escenario 2: capital', 'Escenario 2: aportado'])
    expect(monthly.rows).toEqual([
      [1, 1103.54, 1100, 50, 50],
      [2, 1207.1, 1200, null, null],
    ])
  })

  it('says what the projection starts from and the day of that value', () => {
    const [, , source] = projectionSheets(projection)
    expect(source.rows).toEqual([
      ['Selección', 'Ahorro (ahorro)'],
      ['Valor actual', 1000],
      ['Fecha del valor', '2026-12-16'],
      ['Origen del valor', 'Saldo de la Cuenta'],
      ['Precios estimados', 'No'],
    ])
  })
})
