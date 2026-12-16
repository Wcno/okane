import { describe, expect, it } from 'vitest'
import { positionTotals } from './valuation'

const marketClose = { value: '22.84', price: '11.42', provider: 'twelvedata', date: '2026-12-15' }
const manual = { cost: '25.00', value: '27.40', marketClose }

describe('positionTotals', () => {
  it('keeps manual and closing valuations separate and measures gain against the cost of open units', () => {
    const totals = positionTotals([manual, { cost: '11.60', value: '22.84', marketClose }])
    expect(totals).toEqual({
      value: '50.24', cost: '36.60', return: { amount: '13.64', percent: '37.27' },
      marketCount: 2, marketValue: '45.68',
    })
  })

  it('omits the market total when even one instrument lacks a close', () => {
    expect(positionTotals([manual, { cost: '20.00', value: '13.00', marketClose: null }])).toMatchObject({
      marketCount: 1, marketValue: null, return: { amount: '-4.60', percent: '-10.22' },
    })
    expect(positionTotals([]).marketValue).toBeNull()
  })
})
