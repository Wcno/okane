import { useSignedInUser } from '../auth/context'
import { IncomeSourceEditor } from '../components/incomeSources/IncomeSourceEditor'
import { OneIncomeSourceScreen } from '../components/incomeSources/OneIncomeSourceScreen'
import { DeleteLink } from '../components/screen/DeleteLink'
import { ScreenHeader } from '../components/screen/Screen'
import { renameIncomeSource, type IncomeSource } from '../incomeSources/api'
import { incomeSourcesBack } from '../incomeSources/presentation'
import { useAfterIncomeSourceChange } from '../incomeSources/useAfterIncomeSourceChange'

function EditForm({ source }: { source: IncomeSource }) {
  const { csrfToken } = useSignedInUser()
  const afterChange = useAfterIncomeSourceChange()

  return (
    <>
      <ScreenHeader
        title="Editar Fuente de ingreso"
        back={incomeSourcesBack}
        intro="El nombre nuevo se ve también en tus Ingresos pasados."
      />
      <IncomeSourceEditor
        initial={{ name: source.name }}
        sourceKey={source.key}
        save={(input) => renameIncomeSource(source.id, input, csrfToken)}
        onSaved={(saved) => afterChange('renamed', saved)}
        submitLabel="Guardar cambios"
        submittingLabel="Guardando…"
      >
        <DeleteLink to={`/income-sources/${source.id}/archive`} icon={source.hasRecords ? 'archive' : 'delete'}>
          {source.hasRecords ? 'Archivar esta Fuente' : 'Eliminar esta Fuente'}
        </DeleteLink>
      </IncomeSourceEditor>
    </>
  )
}

/** Renames one of the User's Income Sources, initial ones included. */
export function IncomeSourceEdit() {
  return (
    <OneIncomeSourceScreen title="Editar Fuente de ingreso">
      {(source) => <EditForm key={source.id} source={source} />}
    </OneIncomeSourceScreen>
  )
}
