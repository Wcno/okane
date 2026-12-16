import { describe, expect, it } from 'vitest'
import { afterSignIn } from './redirect'

describe('afterSignIn', () => {
  it('returns to the screen that asked for a session', () => {
    expect(afterSignIn({ from: '/budgets?month=2026-11', owner: null }, 7)).toBe('/budgets?month=2026-11')
  })

  it('returns the same User to their screen after their session ended', () => {
    expect(afterSignIn({ from: '/budgets?month=2026-11', owner: 7 }, 7)).toBe('/budgets?month=2026-11')
  })

  it('never hands the previous User’s screen to another User of the tab', () => {
    expect(afterSignIn({ from: '/movements?q=clinica', owner: 7 }, 8)).toBe('/dashboard')
  })

  it('opens the Panel when no screen asked', () => {
    expect(afterSignIn(null, 7)).toBe('/dashboard')
    expect(afterSignIn({}, 7)).toBe('/dashboard')
  })

  it('never leaves the application', () => {
    for (const from of ['https://evil.example', '//evil.example', '/\\evil.example', 'dashboard', 42]) {
      expect(afterSignIn({ from }, 7)).toBe('/dashboard')
    }
  })

  it('never returns to an authentication screen', () => {
    for (const from of ['/login', '/register', '/logout']) {
      expect(afterSignIn({ from }, 7)).toBe('/dashboard')
    }
  })
})
