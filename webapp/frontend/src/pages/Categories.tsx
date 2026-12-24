import { Tags } from 'lucide-react'
import type { Category } from '../categories/api'
import { useCatalog } from '../categories/catalog'
import { groupCategories } from '../categories/presentation'
import { CategoryChip } from '../components/expenses/CategoryChip'
import { RecordRow } from '../components/screen/RecordRow'
import { EmptyState, NoticeBanner, ScreenHeader, cardClassName } from '../components/screen/Screen'
import { useScreenNotice } from '../lib/notice'
import { t } from '../i18n/t'

function Group({
  id,
  title,
  note,
  categories,
  editable,
}: {
  id: string
  title: string
  note?: string
  categories: Category[]
  editable: boolean
}) {
  return (
    <section aria-labelledby={id} className={cardClassName}>
      <h2 id={id} className="text-[1.08rem] font-semibold tracking-[-0.01em]">
        {title}
      </h2>
      {note && <p className="mt-1 text-[0.9rem] text-ink-3">{note}</p>}
      <ul className="mt-3 grid gap-x-7 divide-line max-sm:divide-y sm:grid-cols-2 xl:grid-cols-3">
        {categories.map((category) => (
          <RecordRow
            key={category.id}
            to={editable ? `/categories/${category.id}/edit` : undefined}
            action={t('Editar Categoría')}
            icon={<CategoryChip categoryId={category.id} />}
            title={category.name}
          />
        ))}
      </ul>
    </section>
  )
}

const createAction = { to: '/categories/create', label: t('Nueva Categoría'), shortLabel: t('Nueva') }

/** The Categories of the User: the ones in use and the archived ones. */
export function Categories() {
  const categories = useCatalog()
  const notice = useScreenNotice()?.notice ?? null
  const { active, archived } = groupCategories(categories)

  return (
    <>
      <ScreenHeader
        title={t('Categorías')}
        intro={t('Con ellas ordenas tus Gastos y pones límites en tus Presupuestos.')}
        action={active.length > 0 || archived.length > 0 ? createAction : undefined}
      />

      <NoticeBanner notice={notice} className="max-w-[44rem]" />

      {active.length === 0 && archived.length === 0 ? (
        <EmptyState
          icon={Tags}
          title={t('No tienes Categorías')}
          text={t('Crea las que necesites para ordenar tus Gastos y ponerles límite en tus Presupuestos.')}
          action={{ to: createAction.to, label: t('Crear una Categoría') }}
        />
      ) : (
        <div className="space-y-4 lg:space-y-5">
          {active.length > 0 && <Group id="active-title" title={t('Tus Categorías')} categories={active} editable />}
          {archived.length > 0 && (
            <Group
              id="archived-title"
              title={t('Archivadas')}
              note={t('No se ofrecen para Gastos ni Presupuestos nuevos; los pasados se siguen viendo.')}
              categories={archived}
              editable={false}
            />
          )}
        </div>
      )}
    </>
  )
}
