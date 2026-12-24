import { useSyncExternalStore } from 'react'
import { listIncomeSources, type IncomeSource } from './api'
import { t } from '../i18n/t'

let catalog: IncomeSource[] = []
const listeners = new Set<() => void>()

/** Replaces the Income Sources every screen names; the app shell loads them with the Categories. */
export function setSourceCatalog(sources: IncomeSource[]) {
  catalog = sources
  listeners.forEach((listener) => listener())
}

/** Reads the Income Sources again, after the User created, renamed, archived or deleted one. */
export async function reloadSourceCatalog() {
  setSourceCatalog((await listIncomeSources()).sources)
}

/** The Income Sources the User can name, archived ones included, so history keeps its names. */
export const useSourceCatalog = (): IncomeSource[] =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => catalog,
  )

/** What an Income's Source is called; an Income without one is «Sin fuente». */
export const UNASSIGNED_NAME = t('Sin fuente')

export const findSource = (id: number | null): IncomeSource | undefined =>
  id === null ? undefined : catalog.find((source) => source.id === id)

/** The name of an Income's Source; one gone from the list reads as having none rather than breaking its screen. */
export const sourceName = (id: number | null): string => findSource(id)?.name ?? UNASSIGNED_NAME

/** The Income Sources a new Income may use. */
export const isOffered = (source: IncomeSource) => source.archivedAt === null
