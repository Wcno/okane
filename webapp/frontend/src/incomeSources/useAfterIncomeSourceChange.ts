import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import type { ScreenNotice } from '../lib/notice'
import type { IncomeSource } from './api'
import { reloadSourceCatalog } from './catalog'
import { incomeSourceNotice, incomeSourcesBack, type IncomeSourceChange } from './presentation'

/** What every change of an Income Source ends with: the catalog is read again, then back to the list with a notice. */
export function useAfterIncomeSourceChange() {
  const navigate = useNavigate()
  return useCallback(
    async (change: IncomeSourceChange, source: Pick<IncomeSource, 'name'>) => {
      await reloadSourceCatalog().catch(() => undefined)
      const state: ScreenNotice = { notice: incomeSourceNotice(change, source) }
      navigate(incomeSourcesBack.to, { state })
    },
    [navigate],
  )
}
