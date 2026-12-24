import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const reload = vi.fn()
const stored = new Map<string, string>()

beforeEach(() => {
  vi.resetModules()
  stored.clear()
  reload.mockClear()
  vi.stubGlobal('window', { location: { reload } })
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('the language of this device', () => {
  it('is Spanish until another one is chosen', async () => {
    expect((await import('./language')).chosenLanguage).toBe('es')
  })

  it('is Spanish when what is stored is not a language of Okane', async () => {
    stored.set('okane:language', 'toString')
    expect((await import('./language')).chosenLanguage).toBe('es')
  })

  it('keeps the choice and loads the page again', async () => {
    const { chooseLanguage } = await import('./language')

    expect(chooseLanguage('en')).toBe(true)

    expect(reload).toHaveBeenCalledOnce()
    vi.resetModules()
    expect((await import('./language')).chosenLanguage).toBe('en')
  })

  it('stays as it is when the browser does not let Okane store it', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('blocked') },
      setItem: () => { throw new Error('blocked') },
    })
    const { chooseLanguage, chosenLanguage } = await import('./language')

    expect(chosenLanguage).toBe('es')
    expect(chooseLanguage('en')).toBe(false)
    expect(reload).not.toHaveBeenCalled()
  })
})
