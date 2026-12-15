import { describe, expect, it } from 'vitest'
import { toneOf } from './appearance'

const KEYS = ['housing', 'food', 'transport', 'utilities', 'health', 'entertainment', 'education']

describe('toneOf', () => {
  it('keeps one hue for each of the seven first initial Categories', () => {
    expect(KEYS.map(toneOf)).toEqual([1, 2, 3, 4, 5, 6, 7].map((hue) => `var(--cat-${hue})`))
  })

  it('gives "Otros", the later initial Categories and every Category without a key the neutral tone', () => {
    expect([toneOf('other'), toneOf('pets'), toneOf(null), toneOf('unknown')]).toEqual(
      Array(4).fill('var(--cat-0)'),
    )
  })
})
