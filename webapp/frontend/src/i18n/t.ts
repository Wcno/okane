import { createElement, Fragment, type ReactNode } from 'react'
import { chosenLanguage, type Language } from './language'

/**
 * The texts of the interface. The source holds the Spanish text and `t` answers it in the
 * language this device chose, so a screen reads as it looks. `en.ts` has the English ones;
 * it is downloaded only by who chose it, before any module that names a label runs.
 */
const english = chosenLanguage === 'en' ? await import('./en').catch(() => null) : null

/** The language on screen: Spanish when the English texts could not be downloaded. */
export const language: Language = english ? 'en' : 'es'

if (typeof document !== 'undefined') document.documentElement.lang = language

/** What follows a bar tells apart two uses of one Spanish word, as in 'Gastos|tipo de Cuenta'; it is never shown. */
const translated = (text: string) => english?.en[text] ?? text.replace(/\|.*$/, '')

/** `t('Saldo de {account}', { account: name })`. The text must be written in place, for the tests to find it. */
export function t(text: string, values: Record<string, string | number> = {}): string {
  return translated(text).replace(/\{(\w+)\}/g, (hole, name) => (Object.hasOwn(values, name) ? String(values[name]) : hole))
}

/** `t` for a sentence with elements inside, so each language puts them where its grammar asks. */
export function tx(text: string, values: Record<string, ReactNode>): ReactNode {
  return translated(text)
    .split(/\{(\w+)\}/)
    .map((part, index) => (index % 2 === 0 ? part : createElement(Fragment, { key: index }, values[part])))
}

/** A message the server wrote, always in Spanish; one without a translation is shown as it came. */
export const tServer = (message: string): string => english?.translateServerMessage(message) ?? message
