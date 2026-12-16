import { startTransition, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { endSession, fetchSession, type Session } from './api'
import { AuthContext, type SessionState } from './context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [lastUserId, setLastUserId] = useState<number | null>(null)
  const signedInId = state.status === 'ready' ? (state.session.user?.id ?? null) : null
  // Adjusting state while rendering, as React documents, spares an effect and a frame with the old value.
  if (signedInId !== null && signedInId !== lastUserId) setLastUserId(signedInId)

  useEffect(() => {
    let current = true
    fetchSession().then(
      (session) => current && setState({ status: 'ready', session }),
      (error: Error) => current && setState({ status: 'unavailable', message: error.message }),
    )
    return () => {
      current = false
    }
  }, [attempt])

  const reload = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((count) => count + 1)
  }, [])

  const adopt = useCallback((session: Session) => setState({ status: 'ready', session }), [])

  const signOut = useCallback(
    async (beforeForgettingUser?: () => void) => {
      if (state.status !== 'ready') return
      await endSession(state.session.csrfToken)
      // The router navigates inside a transition. Forgetting the User in the
      // same transition lets a screen that needs a session move away in the
      // same render, before the guard would send it to /login.
      const session = state.session
      startTransition(() => {
        beforeForgettingUser?.()
        setState({ status: 'ready', session: { ...session, user: null } })
      })
    },
    [state],
  )

  const value = useMemo(
    () => ({ state, lastUserId, reload, adopt, signOut }),
    [state, lastUserId, reload, adopt, signOut],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
