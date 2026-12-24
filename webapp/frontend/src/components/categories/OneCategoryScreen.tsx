import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { getCategory, type Category } from '../../categories/api'
import { categoriesBack } from '../../categories/presentation'
import { useLoaded } from '../../lib/useLoaded'
import { NotHere, Pending, ScreenHeader } from '../screen/Screen'
import { t } from '../../i18n/t'

const CATEGORY_ID = /^[1-9]\d{0,17}$/

const notHere = {
  title: t('No encontramos esta Categoría'),
  text: t('Puede que la hayas eliminado o que la dirección esté incompleta. Vuelve a tus Categorías para elegirla de la lista.'),
}

const archived = {
  title: t('Esta Categoría ya está archivada'),
  text: t('Ya no se ofrece para registrar nada nuevo. Sus Gastos y Presupuestos pasados se conservan y se siguen viendo.'),
}

function LoadedCategory({
  categoryId,
  title,
  children,
}: {
  categoryId: number
  title: string
  children: (category: Category) => ReactNode
}) {
  const { state, retry } = useLoaded(() => getCategory(categoryId), { scope: categoryId })

  if (state.status === 'gone') return <NotHere {...notHere} back={categoriesBack} />
  if (state.status !== 'ready') {
    return (
      <>
        <ScreenHeader title={title} back={categoriesBack} />
        <Pending state={state} retry={retry} loading={t('Cargando la Categoría…')} />
      </>
    )
  }
  const category = state.value
  if (category.archivedAt !== null) return <NotHere {...archived} back={categoriesBack} />
  return <>{children(category)}</>
}

/** Frame of the screens that act on one active Category of the User, named by the `:id` of the route. */
export function OneCategoryScreen({ title, children }: { title: string; children: (category: Category) => ReactNode }) {
  const { id } = useParams()
  if (!CATEGORY_ID.test(id ?? '')) return <NotHere {...notHere} back={categoriesBack} />
  return (
    <LoadedCategory categoryId={Number(id)} title={title}>
      {children}
    </LoadedCategory>
  )
}
