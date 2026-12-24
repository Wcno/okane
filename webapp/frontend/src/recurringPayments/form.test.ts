import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Account } from '../accounts/api'
import { earliestStart, reservationsUntilNow, validateConfirmation, validateRecurringPayment, type RecurringPaymentDraft } from './form'

const account = (patch: Partial<Account> = {}): Account => ({
  id: 3,
  name: 'Cuenta corriente',
  type: 'spending',
  openingBalance: '0.00',
  openingDate: '2026-01-01',
  annualInterestRate: null,
  balance: '0.00',
  hasRecords: false,
  archivedAt: null,
  ...patch,
})

const accounts = [account()]

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-02T15:00:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('validateRecurringPayment', () => {
  const draft: RecurringPaymentDraft = {
    description: ' Alquiler ',
    amount: '100',
    categoryId: 1,
    accountId: 3,
    dayOfMonth: '31',
    startDate: '2026-11-01',
  }

  it('accepts a rule and turns it into what the API takes', () => {
    expect(validateRecurringPayment(draft, { accounts })).toEqual({
      ok: true,
      value: { description: 'Alquiler', amount: '100.00', accountId: 3, categoryId: 1, dayOfMonth: 31, startDate: '2026-11-01' },
    })
  })

  it('allows a start date in the future', () => {
    expect(validateRecurringPayment({ ...draft, startDate: '2027-01-01' }, { accounts }).ok).toBe(true)
  })

  it('takes a start up to twelve months back, by whole months', () => {
    expect(earliestStart()).toBe('2025-12-01')
    expect(validateRecurringPayment({ ...draft, startDate: '2025-12-01' }, { accounts }).ok).toBe(true)
    expect(validateRecurringPayment({ ...draft, startDate: '2025-11-30' }, { accounts })).toEqual({
      ok: false,
      errors: { startDate: ['Un pago recurrente puede empezar hasta 12 meses atrás. Elige una fecha desde el 1 dic 2025.'] },
    })
  })

  it('keeps the older start of a rule that already had it', () => {
    const kept = { accounts, currentStart: '2020-03-01' }
    expect(validateRecurringPayment({ ...draft, startDate: '2020-03-01' }, kept).ok).toBe(true)
    expect(validateRecurringPayment({ ...draft, startDate: '2020-03-02' }, kept).ok).toBe(false)
  })

  it('names every field that is wrong', () => {
    const outcome = validateRecurringPayment(
      { description: 'x'.repeat(141), amount: '0', categoryId: null, accountId: null, dayOfMonth: '32', startDate: '' },
      { accounts },
    )

    expect(outcome.ok).toBe(false)
    if (outcome.ok) return
    expect(Object.keys(outcome.errors).sort()).toEqual(
      ['accountId', 'amount', 'categoryId', 'dayOfMonth', 'description', 'startDate'].sort(),
    )
  })

  it('rejects day 0, a decimal day and text', () => {
    for (const dayOfMonth of ['0', '1.5', 'ab', '']) {
      const outcome = validateRecurringPayment({ ...draft, dayOfMonth }, { accounts })
      expect(outcome).toMatchObject({ ok: false, errors: { dayOfMonth: [expect.any(String)] } })
    }
  })

  it('explains an amount that is too large', () => {
    const outcome = validateRecurringPayment({ ...draft, amount: '1000000000000' }, { accounts })
    expect(outcome).toMatchObject({ ok: false, errors: { amount: [expect.stringContaining('demasiado grande')] } })
  })
})

describe('validateConfirmation', () => {
  const draft = { amount: '120', accountId: 3, date: '2026-12-02' }
  const context = { accounts, reservedFrom: '2026-11-01' }

  it('accepts the reviewed payment, today by default', () => {
    expect(validateConfirmation(draft, context)).toEqual({
      ok: true,
      value: { amount: '120.00', accountId: 3, date: '2026-12-02' },
    })
  })

  it('takes "today" in Panama at the moment of the check', () => {
    vi.setSystemTime(new Date('2026-12-03T02:00:00Z'))

    expect(validateConfirmation(draft, context).ok).toBe(true)
    expect(validateConfirmation({ ...draft, date: '2026-12-03' }, context)).toMatchObject({
      ok: false,
      errors: { date: [expect.stringContaining('futura')] },
    })
  })

  it('rejects a day before the reservation began, with that day in Spanish', () => {
    expect(validateConfirmation({ ...draft, date: '2026-10-31' }, context)).toMatchObject({
      ok: false,
      errors: { date: [expect.stringContaining('1 nov 2026')] },
    })
  })

  it('rejects a day before the Account began', () => {
    expect(
      validateConfirmation({ ...draft, date: '2025-12-31' }, { accounts, reservedFrom: '2026-01-01' }),
    ).toMatchObject({ ok: false, errors: { date: [expect.stringContaining('Cuenta')] } })
  })

  it('rejects a zero amount and a missing Account', () => {
    expect(validateConfirmation({ ...draft, amount: '0', accountId: null }, context)).toMatchObject({
      ok: false,
      errors: { amount: [expect.any(String)], accountId: [expect.any(String)] },
    })
  })
})

describe('reservationsUntilNow', () => {
  it('counts one a month from the first due day through this month', () => {
    expect(reservationsUntilNow({ dayOfMonth: '5', startDate: '2025-12-01' })).toBe(13)
    expect(reservationsUntilNow({ dayOfMonth: '5', startDate: '2026-10-05' })).toBe(3)
    // October's day 5 was already past at the start.
    expect(reservationsUntilNow({ dayOfMonth: '5', startDate: '2026-10-06' })).toBe(2)
    expect(reservationsUntilNow({ dayOfMonth: '31', startDate: '2026-09-30' })).toBe(4)
    expect(reservationsUntilNow({ dayOfMonth: '31', startDate: '2026-12-02' })).toBe(1)
  })

  it('says none for a future start or a draft that cannot be saved', () => {
    expect(reservationsUntilNow({ dayOfMonth: '5', startDate: '2027-01-01' })).toBe(0)
    expect(reservationsUntilNow({ dayOfMonth: '', startDate: '2026-10-05' })).toBe(0)
    expect(reservationsUntilNow({ dayOfMonth: '32', startDate: '2026-10-05' })).toBe(0)
    expect(reservationsUntilNow({ dayOfMonth: '5', startDate: '2006-12-01' })).toBe(0)
    expect(reservationsUntilNow({ dayOfMonth: '5', startDate: '' })).toBe(0)
  })
})
