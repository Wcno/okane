export const authRoutes = ['/login', '/register', '/logout']

/** Router state that tells /login a new password was just saved from a reset link. */
export const PASSWORD_RESET = { passwordReset: true }

export const isPasswordResetState = (state: unknown) => (state as typeof PASSWORD_RESET | null)?.passwordReset === true

const HOME = '/dashboard'

/** What RequireSession saves for /login: the screen asked for, and whose session had just ended there. */
export interface ReturnState {
  from: string
  /** The User of the tab before the session ended; null when nobody had signed in yet. */
  owner: number | null
}

/**
 * Where to go once a session opens: the in-app screen saved in the router
 * state by RequireSession, or the Panel. Anything else could leave the app.
 * Another User of the same tab never inherits that screen: its address can
 * carry what the previous User searched for.
 */
export function afterSignIn(locationState: unknown, userId: number): string {
  const { from, owner } = (locationState ?? {}) as { from?: unknown; owner?: unknown }
  if (typeof owner === 'number' && owner !== userId) return HOME
  if (typeof from !== 'string' || !/^\/(?![/\\])/.test(from)) return HOME
  const pathname = from.split(/[?#]/)[0]
  return authRoutes.includes(pathname) ? HOME : from
}
