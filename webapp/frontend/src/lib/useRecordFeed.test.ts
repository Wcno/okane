import { describe, expect, it } from 'vitest'
import type { RecordPage } from './recordPage'
import { extending, type LaterPages } from './useRecordFeed'

type Entry = { id: number }

const pageOf = (...ids: number[]): RecordPage<Entry> => ({ records: ids.map((id) => ({ id })), total: 9, nextPage: 2 })

describe('extending', () => {
  const later = (firstPage: RecordPage<Entry>, ...ids: number[]): LaterPages<Entry> => ({
    firstPage,
    records: ids.map((id) => ({ id })),
    nextPage: 3,
    total: 9,
    more: { status: 'loading' },
  })

  it('applies an answer to the pages of the first page it extends', () => {
    const first = pageOf(1)
    const next = later(first, 2)
    expect(extending(first, () => next)(later(first))).toBe(next)
    expect(extending(first, () => next)(null)).toBe(next)
  })

  it('drops an answer that arrives once the pages of another first page are on hand', () => {
    const before = pageOf(1)
    const now = later(pageOf(5), 6)
    expect(extending(before, () => later(before, 2))(now)).toBe(now)
  })
})
