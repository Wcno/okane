import type { ReactNode } from 'react'
import { listCategories } from '../categories/api'
import { setCatalog } from '../categories/catalog'
import { listIncomeSources } from '../incomeSources/api'
import { setSourceCatalog } from '../incomeSources/catalog'
import { useLoaded } from '../lib/useLoaded'
import { useData } from '../state/context'
import { Pending } from './screen/Screen'
import { t } from '../i18n/t'

/** Loads the Categories and the Income Sources before any screen names one; a failure can be retried. */
export function CatalogGate({ children }: { children: ReactNode }) {
  const { isCurrentSession } = useData()
  const { state, retry } = useLoaded(async () => {
    const [categories, sources] = await Promise.all([listCategories(), listIncomeSources()])
    if (isCurrentSession()) {
      setCatalog(categories)
      setSourceCatalog(sources.sources)
    }
  })

  if (state.status !== 'ready') return <Pending state={state} retry={retry} loading={t('Cargando Okane…')} />
  return <>{children}</>
}
