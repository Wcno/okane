import { describe, expect, it, vi } from 'vitest'
import { allPages } from './allPages'

describe('allPages', () => {
  it('follows the next page until there is none and keeps a record repeated across pages once', async () => {
    const load = vi.fn(async (page: number) =>
      page === 1
        ? { records: [{ id: 1 }, { id: 2 }], total: 3, nextPage: 2 }
        : { records: [{ id: 2 }, { id: 3 }], total: 3, nextPage: null },
    )
    expect(await allPages(load, (record) => record.id)).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }])
    expect(load.mock.calls.map(([page]) => page)).toEqual([1, 2])
  })
})
