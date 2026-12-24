import { useCallback } from 'react'
import { currentAccount } from '../accounts/api'
import { useNavigateWithNotice, type ScreenNotice } from '../lib/notice'
import type { Asset, Trade } from './api'
import { transactionsBack, tradeNotice, type TradeChange } from './presentation'
import { announceMovementsRevision } from '../movements/revision'

/**
 * What a correction or a deletion of a Transacción de inversión ends with: go
 * back to the list with a notice that names the Account's new Balance.
 */
export function useAfterTradeChange() {
  const navigate = useNavigateWithNotice()
  return useCallback(
    async (change: TradeChange, trade: Pick<Trade, 'type' | 'units' | 'cashAmount' | 'commission' | 'accountId'>, asset: Pick<Asset, 'symbol'>) => {
      const account = await currentAccount(trade.accountId)
      const state: ScreenNotice = { notice: tradeNotice(change, trade, asset, account) }
      announceMovementsRevision()
      navigate(transactionsBack.to, { state })
    },
    [navigate],
  )
}
