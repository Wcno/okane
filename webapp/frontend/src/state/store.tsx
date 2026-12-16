import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/context'
import { setCatalog } from '../categories/catalog'
import { setSourceCatalog } from '../incomeSources/catalog'
import { cancelSessionRequests } from '../lib/http'
import type { PendingNotice } from '../lib/notice'
import { DataContext } from './context'

/** Who the app's memory belongs to: a User id, null for a visitor, undefined while unknown. */
function useOwner() {
  const { state } = useAuth()
  return state.status === 'ready' ? (state.session.user?.id ?? null) : undefined
}

export function DataProvider({ children }: { children: ReactNode }) {
  // Keep memory across a session recheck. A new owner gets a new store, so
  // even a late callback from the previous session cannot publish a notice.
  const owner = useOwner()
  const [knownOwner, setKnownOwner] = useState(owner)
  if (owner !== undefined && owner !== knownOwner) setKnownOwner(owner)
  return <SessionData key={knownOwner ?? 'visitor'}>{children}</SessionData>
}

function SessionData({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<string | null>(null)
  const [screenNotice, setScreenNotice] = useState<PendingNotice | null>(null)
  const [isFormOpen, setIsFormOpen] = useState(false)

  const active = useRef(true)
  const isCurrentSession = useCallback(() => active.current, [])

  useLayoutEffect(() => {
    active.current = true
    setCatalog([])
    setSourceCatalog([])
    return () => {
      active.current = false
      cancelSessionRequests()
    }
  }, [])

  const announce = useCallback((message: string) => setNotice(message), [])
  const dismissNotice = useCallback(() => setNotice(null), [])
  const openForm = useCallback(() => setIsFormOpen(true), [])
  const closeForm = useCallback(() => setIsFormOpen(false), [])

  const value = useMemo(
    () => ({ isCurrentSession, screenNotice, setScreenNotice, notice, announce, dismissNotice, isFormOpen, openForm, closeForm }),
    [isCurrentSession, screenNotice, notice, announce, dismissNotice, isFormOpen, openForm, closeForm],
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}
