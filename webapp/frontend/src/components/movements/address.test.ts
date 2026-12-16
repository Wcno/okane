import { describe, expect, it } from 'vitest'
import type { MovementFilter } from '../../movements/api'
import { EVERY_TYPE, filterKey, hasAddressFilter, readFilter, writeFilter } from './address'

const everything: MovementFilter = { types: [], accountId: null, from: '', to: '', incomeSource: null }

describe('writeFilter', () => {
  it('names every type when the User chose every value, so the preferences stay aside', () => {
    const params = writeFilter(everything)
    expect(params.toString()).toBe(`type=${EVERY_TYPE}`)
    expect(hasAddressFilter(params)).toBe(true)
  })

  it('leaves the marker out on an older route, which never starts from the preferences', () => {
    expect(writeFilter(everything, { explicit: false }).toString()).toBe('')
  })

  it('needs no marker when any value narrows the view', () => {
    expect(writeFilter({ ...everything, to: '2026-12-31' }).toString()).toBe('to=2026-12-31')
    expect(writeFilter({ ...everything, accountId: 3 }).toString()).toBe('account=3')
    expect(writeFilter({ ...everything, types: ['transfer'] }).toString()).toBe('type=transfer')
    expect(writeFilter({ ...everything, types: ['income'], incomeSource: 'none' }).toString()).toBe(
      'type=income&source=none',
    )
  })
})

describe('readFilter', () => {
  it('reads the marker as every type, every Account and every day', () => {
    expect(readFilter(writeFilter(everything).toString(), [])).toEqual(everything)
  })

  it('keeps the deep links it always read', () => {
    expect(readFilter('type=income&source=2&account=4&from=2026-11-01&to=2026-11-30', [])).toEqual({
      types: ['income'],
      accountId: 4,
      from: '2026-11-01',
      to: '2026-11-30',
      incomeSource: 2,
    })
    expect(readFilter('', ['expense']).types).toEqual(['expense'])
    expect(readFilter('account=abc&from=yesterday', []).accountId).toBeNull()
  })

  it('round-trips any filter the User can choose', () => {
    const filters: MovementFilter[] = [
      everything,
      { ...everything, types: ['buy', 'sell', 'dividend'], from: '2026-01-01' },
      { ...everything, types: ['income'], incomeSource: 5, accountId: 2 },
    ]
    for (const filter of filters) expect(readFilter(writeFilter(filter).toString(), [])).toEqual(filter)
  })
})

describe('hasAddressFilter', () => {
  it('is false only for an address without filter parameters', () => {
    expect(hasAddressFilter(new URLSearchParams(''))).toBe(false)
    expect(hasAddressFilter(new URLSearchParams('page=2'))).toBe(false)
    expect(hasAddressFilter(new URLSearchParams('from='))).toBe(true)
  })
})

describe('filterKey', () => {
  it('changes with any value of the filter and only with them', () => {
    expect(filterKey({ ...everything })).toBe(filterKey(everything))
    expect(filterKey({ ...everything, from: '2026-12-01' })).not.toBe(filterKey(everything))
    expect(filterKey({ ...everything, accountId: 1 })).not.toBe(filterKey({ ...everything, incomeSource: 1 }))
  })
})
