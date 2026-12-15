import { afterEach, describe, expect, it } from 'vitest'
import type { IncomeSource } from './api'
import { findSource, setSourceCatalog, sourceName } from './catalog'
import { archivedWithIncome, groupIncomeSources, incomeSourceNotice, incomeSourcesOf } from './presentation'

const source = (fields: Partial<IncomeSource>): IncomeSource => ({
  id: 1,
  name: 'Salario',
  key: 'salary',
  hasRecords: false,
  archivedAt: null,
  monthTotal: '0.00',
  ...fields,
})

afterEach(() => setSourceCatalog([]))

describe('income sources presentation', () => {
  it('splits the active Sources from the archived ones', () => {
    const active = source({ id: 1 })
    const archived = source({ id: 2, archivedAt: '2026-11-16T10:00:00Z' })

    expect(groupIncomeSources([archived, active])).toEqual({ active: [active], archived: [archived] })
  })

  it('shows only the archived Sources that received something in the month', () => {
    const quiet = source({ id: 2, archivedAt: '2026-11-16T10:00:00Z' })
    const paid = source({ id: 3, archivedAt: '2026-11-16T10:00:00Z', monthTotal: '50.00' })

    expect(archivedWithIncome([quiet, paid])).toEqual([paid])
  })

  it('names the screen of a month and each change in Spanish', () => {
    expect(incomeSourcesOf('2026-11')).toBe('/income-sources?month=2026-11')
    expect(incomeSourceNotice('archived', { name: 'Beca' })).toBe(
      'Archivaste la Fuente de ingreso Beca. Sus Ingresos pasados la siguen mostrando.',
    )
  })

  it('calls an Income without a known Source «Sin fuente»', () => {
    setSourceCatalog([source({ id: 4, name: 'Intereses', key: 'interest' })])

    expect(sourceName(4)).toBe('Intereses')
    expect(sourceName(null)).toBe('Sin fuente')
    expect(sourceName(99)).toBe('Sin fuente')
    expect(findSource(null)).toBeUndefined()
  })
})
