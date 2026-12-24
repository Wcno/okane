import { useSyncExternalStore } from 'react'

const STORAGE_KEY = 'okane:amounts-hidden'

/** What stands for a hidden amount. Always the same, so it tells neither size nor sign. */
export const HIDDEN_AMOUNT = '$••••'

function readStored(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'true'
  } catch {
    // Storage can be blocked; the choice then lasts until the page closes.
    return false
  }
}

let hidden = readStored()
const listeners = new Set<() => void>()

function apply(next: boolean) {
  if (next === hidden) return
  hidden = next
  listeners.forEach((listener) => listener())
}

/** Follows the choice made in another tab. */
function onStorage(event: StorageEvent) {
  // A null key means the whole storage was cleared.
  if (event.key === STORAGE_KEY || event.key === null) apply(readStored())
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}

/** Whether amounts are hidden on this device. The formatters of `money.ts` ask on every call. */
export const amountsHidden = () => hidden

export function setAmountsHidden(next: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, String(next))
  } catch {
    // See readStored.
  }
  apply(next)
}

/** `amountsHidden` for a component, which renders again with everything below it when the choice changes. */
export const useAmountsHidden = () => useSyncExternalStore(subscribe, amountsHidden, amountsHidden)

const WRITTEN_AMOUNT = /[+−-]?\$\d[\d,]*(?:\.\d+)?/g

/** A sentence that may have been written before the amounts were hidden, such as a notice. */
export const maskAmountsIn = (text: string) => (hidden ? text.replace(WRITTEN_AMOUNT, HIDDEN_AMOUNT) : text)
