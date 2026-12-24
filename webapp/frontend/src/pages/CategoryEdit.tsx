import { useSignedInUser } from '../auth/context'
import { renameCategory, type Category } from '../categories/api'
import { toneOf } from '../categories/appearance'
import { categoriesBack } from '../categories/presentation'
import { useAfterCategoryChange } from '../categories/useAfterCategoryChange'
import { CategoryEditor } from '../components/categories/CategoryEditor'
import { OneCategoryScreen } from '../components/categories/OneCategoryScreen'
import { DeleteLink } from '../components/screen/DeleteLink'
import { ScreenHeader } from '../components/screen/Screen'
import { storedName } from '../i18n/initialNames'
import { t } from '../i18n/t'

function EditForm({ category }: { category: Category }) {
  const { csrfToken } = useSignedInUser()
  const afterChange = useAfterCategoryChange()

  return (
    <>
      <ScreenHeader
        title={t('Editar Categoría')}
        back={categoriesBack}
        intro={t('El nombre y el icono nuevos se ven también en tus Gastos y Presupuestos pasados.')}
      />
      <CategoryEditor
        initial={{ name: category.name, icon: category.icon }}
        tone={toneOf(category.key)}
        save={(input) => renameCategory(category.id, { ...input, name: storedName(category.key, input.name) }, csrfToken)}
        onSaved={(saved) => afterChange('renamed', saved)}
        submitLabel={t('Guardar cambios')}
        submittingLabel={t('Guardando…')}
      >
        <DeleteLink to={`/categories/${category.id}/archive`} icon={category.hasRecords ? 'archive' : 'delete'}>
          {category.hasRecords ? t('Archivar esta Categoría') : t('Eliminar esta Categoría')}
        </DeleteLink>
      </CategoryEditor>
    </>
  )
}

/** Renames one of the User's Categories, initial ones included, or changes its icon. */
export function CategoryEdit() {
  return (
    <OneCategoryScreen title={t('Editar Categoría')}>
      {(category) => <EditForm key={category.id} category={category} />}
    </OneCategoryScreen>
  )
}
