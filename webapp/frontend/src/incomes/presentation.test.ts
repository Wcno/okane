import { afterEach, describe, expect, it } from 'vitest'
import type { IncomeSource } from '../incomeSources/api'
import { setSourceCatalog } from '../incomeSources/catalog'
import type { Income } from './api'
import { savedIncomeNotice } from './notices'
import { describeIncome } from './presentation'

const income: Income = { id: 1, amount: '100.00', accountId: 1, incomeSourceId: null, date: '2026-11-10', description: '' }

const salary: IncomeSource = {
  id: 4,
  name: 'Salario',
  key: 'salary',
  hasRecords: true,
  archivedAt: null,
  monthTotal: '0.00',
}

afterEach(() => setSourceCatalog([]))

describe('describeIncome', () => {
  it('titles an Income by its description and names its Source and Account', () => {
    setSourceCatalog([salary])
    expect(describeIncome({ ...income, description: 'Quincena', incomeSourceId: 4 }, 'Cuenta corriente')).toEqual({
      title: 'Quincena',
      details: 'Salario · Cuenta corriente',
    })
  })

  it('titles an Income without a description by its Source', () => {
    setSourceCatalog([salary])
    expect(describeIncome({ ...income, incomeSourceId: 4 }, 'Ahorro')).toEqual({ title: 'Salario', details: 'Ahorro' })
  })

  it('says «Sin fuente» for an Income without a Source', () => {
    expect(describeIncome(income, 'Ahorro')).toEqual({ title: 'Ingreso', details: 'Sin fuente · Ahorro' })
    expect(describeIncome({ ...income, description: 'Venta' }, 'Ahorro').details).toBe('Sin fuente · Ahorro')
  })

  it('adds the day on request and copes with an Account that is not known', () => {
    expect(describeIncome(income, undefined, { withDate: true }).details).toBe('Sin fuente · 10 nov 2026')
  })
})

describe('savedIncomeNotice', () => {
  it('confirms an Income and its effect on the Balance', () => {
    expect(savedIncomeNotice('created', income, { name: 'Cuenta corriente', balance: '1100.00' })).toBe(
      'Registraste un ingreso de $100.00. Saldo de Cuenta corriente: $1,100.00.',
    )
  })

  it('names each kind of change in Spanish and still confirms without a Balance', () => {
    expect(savedIncomeNotice('updated', income, undefined)).toBe('Guardaste un ingreso de $100.00.')
    expect(savedIncomeNotice('deleted', income, undefined)).toBe('Eliminaste un ingreso de $100.00.')
  })
})
