import { describe, expect, it } from 'vitest'
import { noticeFrom } from './notice'

describe('noticeFrom', () => {
  const pending = { id: 13, value: { notice: 'Creaste Ahorro.' } }

  it('reads the notice only when the navigation and current session match', () => {
    expect(noticeFrom({ noticeId: 13 }, pending)).toEqual(pending.value)
    expect(noticeFrom({ noticeId: 12 }, pending)).toBeNull()
    expect(noticeFrom({ noticeId: 13 }, null)).toBeNull()
  })

  it('ignores old history entries with financial details and invalid references', () => {
    for (const state of [null, undefined, 'x', 3, {}, { notice: 'Creaste Ahorro.' }, { noticeId: '13' }]) {
      expect(noticeFrom(state, pending)).toBeNull()
    }
  })
})
