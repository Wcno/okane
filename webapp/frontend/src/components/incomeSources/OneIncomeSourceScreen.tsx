import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { getIncomeSource, type IncomeSource } from '../../incomeSources/api'
import { incomeSourcesBack } from '../../incomeSources/presentation'
import { useLoaded } from '../../lib/useLoaded'
import { NotHere, Pending, ScreenHeader } from '../screen/Screen'
import { t } from '../../i18n/t'

const SOURCE_ID = /^[1-9]\d{0,17}$/

const notHere = {
  title: t('No encontramos esta Fuente de ingreso'),
  text: t('Puede que la hayas eliminado o que la dirección esté incompleta. Vuelve a tus Fuentes de ingreso para elegirla de la lista.'),
}

const archived = {
  title: t('Esta Fuente de ingreso ya está archivada'),
  text: t('Ya no se ofrece para Ingresos nuevos. Sus Ingresos pasados la siguen mostrando.'),
}

function LoadedSource({
  sourceId,
  title,
  children,
}: {
  sourceId: number
  title: string
  children: (source: IncomeSource) => ReactNode
}) {
  const { state, retry } = useLoaded(() => getIncomeSource(sourceId), { scope: sourceId })

  if (state.status === 'gone') return <NotHere {...notHere} back={incomeSourcesBack} />
  if (state.status !== 'ready') {
    return (
      <>
        <ScreenHeader title={title} back={incomeSourcesBack} />
        <Pending state={state} retry={retry} loading={t('Cargando la Fuente de ingreso…')} />
      </>
    )
  }
  const source = state.value
  if (source.archivedAt !== null) return <NotHere {...archived} back={incomeSourcesBack} />
  return <>{children(source)}</>
}

/** Frame of the screens that act on one active Income Source of the User, named by the `:id` of the route. */
export function OneIncomeSourceScreen({
  title,
  children,
}: {
  title: string
  children: (source: IncomeSource) => ReactNode
}) {
  const { id } = useParams()
  if (!SOURCE_ID.test(id ?? '')) return <NotHere {...notHere} back={incomeSourcesBack} />
  return (
    <LoadedSource sourceId={Number(id)} title={title}>
      {children}
    </LoadedSource>
  )
}
