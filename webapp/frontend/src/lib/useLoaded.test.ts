import { describe, expect, it } from 'vitest'
import { resultFor } from './useLoaded'

describe('resultFor', () => {
  it('keeps results visible while the same filter refreshes', () => {
    const loaded = { status: 'ready', value: ['100.00'] } as const
    expect(resultFor(loaded, 'expenses', 'expenses')).toBe(loaded)
  })

  it('hides previous values and errors as soon as the filter or month changes', () => {
    const failed = { status: 'failed', message: 'Sin conexión' } as const
    expect(resultFor(failed, 'all', 'expenses')).toEqual({ status: 'loading' })
    expect(resultFor(failed, 'expenses', 'expenses')).toBe(failed)
    expect(resultFor({ status: 'ready', value: '200.00' }, '2026-12', '2026-11')).toEqual({ status: 'loading' })
  })
})
