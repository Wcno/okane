import { useCallback, useEffect, useRef, useState } from 'react'
import { NotFoundError } from './http'
import { useSessionEnd } from './useSessionEnd'

export type Loaded<T> =
  | { status: 'loading' }
  | { status: 'failed'; message: string }
  /** The record asked for is not the User's, or no longer exists. */
  | { status: 'gone'; message: string }
  | { status: 'ready'; value: T }

/** A result, including a failure, only belongs to the requested record, month or filter. */
export function resultFor<T>(result: Loaded<T>, loadedFor: unknown, requested: unknown): Loaded<T> {
  return Object.is(loadedFor, requested) ? result : { status: 'loading' }
}

/**
 * Loads data for a screen, and again whenever `reloadOn` changes (the id of the
 * record on screen, a counter that says something changed elsewhere). A failure
 * can be retried. A User whose session ended is sent to sign in again.
 */
export function useLoaded<T>(
  load: () => Promise<T>,
  { reloadOn, scope }: { reloadOn?: unknown; scope?: unknown } = {},
) {
  const endSession = useSessionEnd()
  const [result, setResult] = useState<{ scope: unknown; state: Loaded<T> }>({ scope, state: { status: 'loading' } })
  const [attempt, setAttempt] = useState(0)
  const latestLoad = useRef(load)
  useEffect(() => {
    latestLoad.current = load
  })

  useEffect(() => {
    let current = true
    latestLoad.current().then(
      (value) => current && setResult({ scope, state: { status: 'ready', value } }),
      (error: Error) => {
        if (!current) return
        if (endSession(error)) return
        const status = error instanceof NotFoundError ? 'gone' : 'failed'
        setResult({ scope, state: { status, message: error.message } })
      },
    )
    return () => {
      current = false
    }
  }, [reloadOn, scope, attempt, endSession])

  const retry = useCallback(() => {
    setResult({ scope, state: { status: 'loading' } })
    setAttempt((count) => count + 1)
  }, [scope])

  return { state: resultFor(result.state, result.scope, scope), retry }
}
