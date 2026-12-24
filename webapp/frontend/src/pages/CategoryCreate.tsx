import { useSignedInUser } from '../auth/context'
import { createCategory } from '../categories/api'
import { toneOf } from '../categories/appearance'
import { DEFAULT_ICON } from '../categories/icons'
import { categoriesBack } from '../categories/presentation'
import { useAfterCategoryChange } from '../categories/useAfterCategoryChange'
import { CategoryEditor } from '../components/categories/CategoryEditor'
import { ScreenHeader } from '../components/screen/Screen'
import { t } from '../i18n/t'

/** Creates one of the User's own Categories. */
export function CategoryCreate() {
  const { csrfToken } = useSignedInUser()
  const afterChange = useAfterCategoryChange()

  return (
    <>
      <ScreenHeader
        title={t('Nueva Categoría')}
        back={categoriesBack}
        intro={t('Ponle un nombre y un icono para reconocerla en tus Gastos y Presupuestos.')}
      />
      <CategoryEditor
        initial={{ name: '', icon: DEFAULT_ICON }}
        tone={toneOf(null)}
        save={(input) => createCategory(input, csrfToken)}
        onSaved={(category) => afterChange('created', category)}
        submitLabel={t('Crear Categoría')}
        submittingLabel={t('Creando…')}
      />
    </>
  )
}
