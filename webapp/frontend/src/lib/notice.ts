import { useCallback } from 'react'
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { useData } from '../state/context'

/** The confirmation a list screen shows after a change, kept in memory for this session only. */
export interface ScreenNotice {
  notice: string
  refreshAssetId?: number
}

export interface PendingNotice {
  id: number
  value: ScreenNotice
}

let nextId = 0

/** Only a sequence number enters browser history. The amounts and account names never do. */
export function useNavigateWithNotice() {
  const navigate = useNavigate()
  const { isCurrentSession, setScreenNotice } = useData()
  return useCallback((to: string, { state, replace }: { state?: ScreenNotice; replace?: boolean }) => {
    if (!isCurrentSession()) return
    if (!state) return navigate(to, { replace })
    const id = ++nextId
    setScreenNotice({ id, value: state })
    return navigate(to, { replace, state: { noticeId: id } })
  }, [isCurrentSession, navigate, setScreenNotice])
}

export function noticeFrom(state: unknown, pending: PendingNotice | null): ScreenNotice | null {
  if (!pending || typeof state !== 'object' || state === null) return null
  return (state as { noticeId?: unknown }).noticeId === pending.id ? pending.value : null
}

export function useScreenNotice() {
  const { screenNotice } = useData()
  const location = useLocation()
  const navigation = useNavigationType()
  return navigation === 'POP' ? null : noticeFrom(location.state, screenNotice)
}
