import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatPrice } from '../investments/presentation'
import { compactMoney } from '../netWorth/chart'
import { HIDDEN_AMOUNT, amountsHidden, maskAmountsIn, setAmountsHidden } from './amountVisibility'
import { formatCompactMoney, formatMoney, moneyColor } from './money'

const memoryStorage = (initial: Record<string, string> = {}) => {
  const entries = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => void entries.set(key, value),
  }
}

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()))
afterEach(() => {
  setAmountsHidden(false)
  vi.unstubAllGlobals()
})

describe('hidden amounts', () => {
  it('look the same whatever their size, sign or precision', () => {
    setAmountsHidden(true)

    const shown = [
      formatMoney('0.00'),
      formatMoney('-312.45'),
      formatMoney(1284.6, { sign: true }),
      formatPrice('0.12345678'),
      formatCompactMoney(9000),
      compactMoney(-1_650_000),
    ]
    expect(new Set(shown)).toEqual(new Set([HIDDEN_AMOUNT]))
  })

  it('do not tell their sign by color', () => {
    setAmountsHidden(true)

    expect(moneyColor('-5.00', 'text-ink-2')).toBe('text-ink-2')
    expect(moneyColor('5.00')).toBe('')
  })

  it('come back when they are shown again', () => {
    setAmountsHidden(true)
    setAmountsHidden(false)

    expect(formatMoney('-312.45')).toBe('−$312.45')
  })
})

describe('maskAmountsIn', () => {
  const notice = 'Gasto de $1,204.50 registrado. Saldo de Ahorro 2: −$3.00.'

  it('hides the amounts of a sentence already written and keeps its words', () => {
    setAmountsHidden(true)

    expect(maskAmountsIn(notice)).toBe(`Gasto de ${HIDDEN_AMOUNT} registrado. Saldo de Ahorro 2: ${HIDDEN_AMOUNT}.`)
  })

  it('leaves the sentence alone while amounts are shown', () => {
    expect(maskAmountsIn(notice)).toBe(notice)
  })
})

describe('the choice', () => {
  it('is remembered when the page opens again', async () => {
    vi.stubGlobal('localStorage', memoryStorage({ 'okane:amounts-hidden': 'true' }))
    vi.resetModules()

    const reopened = await import('./amountVisibility')

    expect(reopened.amountsHidden()).toBe(true)
  })

  it('still works for the open page when the browser blocks storage', () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })

    setAmountsHidden(true)

    expect(amountsHidden()).toBe(true)
  })
})
