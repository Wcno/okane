import { describe, expect, it } from 'vitest'
import type { Asset, Position } from './api'
import { cryptoSummary, isCrypto } from './crypto'

const asset = (id: number, symbol: string, assetType: string): Asset => ({
  id,
  provider: 'sample',
  market: assetType === 'Digital Currency' ? 'Binance' : 'XNAS',
  symbol,
  name: symbol,
  assetType,
  currency: 'USD',
})

const position = (
  item: Asset,
  value: string,
  cost: string,
  estimated = false,
): Position => ({
  asset: item,
  units: '1.00000000',
  cost,
  averageCost: cost,
  price: { value, source: estimated ? 'last_transaction' : 'provider', date: '2026-12-14', estimated },
  marketClose: null,
  canRefresh: false,
  closeCurrent: false,
  value,
  portfolioPercent: null,
  accounts: [{ accountId: 1, accountName: 'Bróker', units: '1.00000000', cost, averageCost: cost }],
})

const bitcoin = asset(1, 'BTC/USD', 'Digital Currency')
const ether = asset(2, 'ETH/USD', 'Digital Currency')
const apple = asset(3, 'AAPL', 'Common Stock')

describe('isCrypto', () => {
  it('recognizes the digital currency type of the quotes service', () => {
    expect(isCrypto(bitcoin)).toBe(true)
  })

  it('leaves stocks, funds and Assets without a type out', () => {
    expect(isCrypto(apple)).toBe(false)
    expect(isCrypto(asset(4, 'VOO', 'ETF'))).toBe(false)
    expect(isCrypto(asset(5, 'X', ''))).toBe(false)
  })
})

describe('cryptoSummary', () => {
  it('adds up only the cryptocurrencies and measures their share of every Position', () => {
    const summary = cryptoSummary([
      position(apple, '600.00', '500.00'),
      position(bitcoin, '300.00', '200.00'),
      position(ether, '100.00', '150.00'),
    ])

    expect(summary.holdings.map((holding) => holding.position.asset.symbol)).toEqual(['BTC/USD', 'ETH/USD'])
    expect(summary.value).toBe('400.00')
    expect(summary.cost).toBe('350.00')
    expect(summary.return).toEqual({ amount: '50.00', percent: '14.29' })
    expect(summary.portfolioPercent).toBe('40.00')
    expect(summary.estimated).toBe(false)
  })

  it('gives each cryptocurrency its gain over cost and its share of the cryptocurrencies', () => {
    const [bitcoinHolding, etherHolding] = cryptoSummary([
      position(bitcoin, '300.00', '200.00'),
      position(ether, '100.00', '150.00'),
    ]).holdings

    expect(bitcoinHolding.return).toEqual({ amount: '100.00', percent: '50.00' })
    expect(bitcoinHolding.cryptoPercent).toBe('75.00')
    expect(etherHolding.return).toEqual({ amount: '-50.00', percent: '-33.33' })
    expect(etherHolding.cryptoPercent).toBe('25.00')
  })

  it('rounds half away from zero, as api-service does', () => {
    // A loss of 1 over 6 is -16.666…, and 0.125 of a cent rounds out, not toward zero.
    expect(cryptoSummary([position(bitcoin, '5.00', '6.00')]).return.percent).toBe('-16.67')
    expect(cryptoSummary([position(bitcoin, '1.01', '8.00')]).return.percent).toBe('-87.38')
  })

  it('says the percentages do not apply without a positive base', () => {
    const summary = cryptoSummary([position(bitcoin, '0.00', '0.00')])

    expect(summary.return).toEqual({ amount: '0.00', percent: null })
    expect(summary.portfolioPercent).toBeNull()
    expect(summary.holdings[0].cryptoPercent).toBeNull()
  })

  it('keeps every cent of a large market valuation without floating-point loss', () => {
    const summary = cryptoSummary([position(bitcoin, '90071992547409.93', '90071992547409.92')])

    expect(summary.value).toBe('90071992547409.93')
    expect(summary.return).toEqual({ amount: '0.01', percent: '0.00' })
  })

  it('marks the summary estimated when a cryptocurrency price is', () => {
    expect(cryptoSummary([position(bitcoin, '10.00', '5.00', true)]).estimated).toBe(true)
    expect(cryptoSummary([position(apple, '10.00', '5.00', true), position(bitcoin, '10.00', '5.00')]).estimated).toBe(
      false,
    )
  })

  it('is empty when no cryptocurrency is held', () => {
    const summary = cryptoSummary([position(apple, '600.00', '500.00')])

    expect(summary.holdings).toEqual([])
    expect(summary.value).toBe('0.00')
    expect(summary.portfolioPercent).toBe('0.00')
  })
})
