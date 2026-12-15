import { useSignedInUser } from '../auth/context'
import { IncomeSourceChip } from '../components/incomeSources/IncomeSourceChip'
import { OneIncomeSourceScreen } from '../components/incomeSources/OneIncomeSourceScreen'
import { ConfirmCard, RecordSummary } from '../components/screen/ConfirmCard'
import { ScreenHeader } from '../components/screen/Screen'
import { deleteIncomeSource, type IncomeSource } from '../incomeSources/api'
import { incomeSourcesBack } from '../incomeSources/presentation'
import { useAfterIncomeSourceChange } from '../incomeSources/useAfterIncomeSourceChange'

function Confirmation({ source }: { source: IncomeSource }) {
  const { csrfToken } = useSignedInUser()
  const afterChange = useAfterIncomeSourceChange()
  // An Income Source with Incomes is archived instead: deleting it would rewrite history.
  const willArchive = source.hasRecords
  const label = willArchive ? 'Archivar Fuente' : 'Eliminar Fuente'

  return (
    <>
      <ScreenHeader title={label} back={incomeSourcesBack} />
      <ConfirmCard
        summary={<RecordSummary icon={<IncomeSourceChip sourceKey={source.key} />} title={source.name} />}
        message={
          willArchive
            ? 'Esta Fuente tiene Ingresos; se archivará y conservará su historial. Dejará de ofrecerse para Ingresos nuevos, y sus Ingresos pasados la siguen mostrando.'
            : 'Esta Fuente no tiene Ingresos. Se borrará por completo y no podrás recuperarla.'
        }
        cancel={{ to: incomeSourcesBack.to, label: 'Cancelar' }}
        confirm={{
          label,
          busyLabel: willArchive ? 'Archivando…' : 'Eliminando…',
          run: () => deleteIncomeSource(source.id, csrfToken),
          onSaved: (removal) => afterChange(removal.result, source),
          failure: 'No pudimos completar el cambio. Inténtalo de nuevo.',
        }}
      />
    </>
  )
}

/** Delete screen of an Income Source: removes one without Incomes, archives one that has them. */
export function IncomeSourceArchive() {
  return (
    <OneIncomeSourceScreen title="Eliminar Fuente de ingreso">
      {(source) => <Confirmation source={source} />}
    </OneIncomeSourceScreen>
  )
}
