const STORAGE_KEY = 'okane:language'

/** The languages of the interface. Each one names itself, so whoever reads it finds it from any other. */
export const LANGUAGES = { es: 'Español', en: 'English' }

export type Language = keyof typeof LANGUAGES

export const isLanguage = (value: string | null): value is Language => value !== null && Object.hasOwn(LANGUAGES, value)

function readStored(): Language {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return isLanguage(stored) ? stored : 'es'
  } catch {
    // Storage can be blocked, or missing outside a browser; Okane speaks Spanish then.
    return 'es'
  }
}

/** The language this device chose. It holds until the page loads again, because labels are read once. */
export const chosenLanguage = readStored()

/** Keeps the choice on this device and loads the page again in that language. False when it could not be kept. */
export function chooseLanguage(next: Language): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    return false
  }
  window.location.reload()
  return true
}
