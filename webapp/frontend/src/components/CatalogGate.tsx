import type { ReactNode } from 'react'
import { listCategories } from '../categories/api'
import { setCatalog } from '../categories/catalog'
import { listIncomeSources } from '../incomeSources/api'
import { setSourceCatalog } from '../incomeSources/catalog'
import { useLoaded } from '../lib/useLoaded'
import { Pending } from './screen/Screen'

/** Loads the Categories and the Income Sources before any screen names one; a failure can be retried. */
export function CatalogGate({ children }: { children: ReactNode }) {
  const { state, retry } = useLoaded(async () => {
    const [categories, sources] = await Promise.all([listCategories(), listIncomeSources()])
    setCatalog(categories)
    setSourceCatalog(sources.sources)
    return categories
  })

  if (state.status !== 'ready') return <Pending state={state} retry={retry} loading="Cargando Okane…" />
  return <>{children}</>
}
