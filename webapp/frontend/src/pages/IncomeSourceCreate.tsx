import { useSignedInUser } from '../auth/context'
import { IncomeSourceEditor } from '../components/incomeSources/IncomeSourceEditor'
import { ScreenHeader } from '../components/screen/Screen'
import { createIncomeSource } from '../incomeSources/api'
import { incomeSourcesBack } from '../incomeSources/presentation'
import { useAfterIncomeSourceChange } from '../incomeSources/useAfterIncomeSourceChange'
import { t } from '../i18n/t'

/** Creates one of the User's own Income Sources. */
export function IncomeSourceCreate() {
  const { csrfToken } = useSignedInUser()
  const afterChange = useAfterIncomeSourceChange()

  return (
    <>
      <ScreenHeader
        title={t('Nueva Fuente de ingreso')}
        back={incomeSourcesBack}
        intro={t('Ponle un nombre para reconocerla al registrar tus Ingresos.')}
      />
      <IncomeSourceEditor
        initial={{ name: '' }}
        sourceKey={null}
        save={(input) => createIncomeSource(input, csrfToken)}
        onSaved={(source) => afterChange('created', source)}
        submitLabel={t('Crear Fuente')}
        submittingLabel={t('Creando…')}
      />
    </>
  )
}
