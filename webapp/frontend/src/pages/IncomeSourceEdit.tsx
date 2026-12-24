import { useSignedInUser } from '../auth/context'
import { IncomeSourceEditor } from '../components/incomeSources/IncomeSourceEditor'
import { OneIncomeSourceScreen } from '../components/incomeSources/OneIncomeSourceScreen'
import { DeleteLink } from '../components/screen/DeleteLink'
import { ScreenHeader } from '../components/screen/Screen'
import { renameIncomeSource, type IncomeSource } from '../incomeSources/api'
import { incomeSourcesBack } from '../incomeSources/presentation'
import { useAfterIncomeSourceChange } from '../incomeSources/useAfterIncomeSourceChange'
import { storedName } from '../i18n/initialNames'
import { t } from '../i18n/t'

function EditForm({ source }: { source: IncomeSource }) {
  const { csrfToken } = useSignedInUser()
  const afterChange = useAfterIncomeSourceChange()

  return (
    <>
      <ScreenHeader
        title={t('Editar Fuente de ingreso')}
        back={incomeSourcesBack}
        intro={t('El nombre nuevo se ve también en tus Ingresos pasados.')}
      />
      <IncomeSourceEditor
        initial={{ name: source.name }}
        sourceKey={source.key}
        save={(input) => renameIncomeSource(source.id, { name: storedName(source.key, input.name) }, csrfToken)}
        onSaved={(saved) => afterChange('renamed', saved)}
        submitLabel={t('Guardar cambios')}
        submittingLabel={t('Guardando…')}
      >
        <DeleteLink to={`/income-sources/${source.id}/archive`} icon={source.hasRecords ? 'archive' : 'delete'}>
          {source.hasRecords ? t('Archivar esta Fuente') : t('Eliminar esta Fuente')}
        </DeleteLink>
      </IncomeSourceEditor>
    </>
  )
}

/** Renames one of the User's Income Sources, initial ones included. */
export function IncomeSourceEdit() {
  return (
    <OneIncomeSourceScreen title={t('Editar Fuente de ingreso')}>
      {(source) => <EditForm key={source.id} source={source} />}
    </OneIncomeSourceScreen>
  )
}
