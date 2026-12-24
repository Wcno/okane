import { useSignedInUser } from '../auth/context'
import { IncomeSourceChip } from '../components/incomeSources/IncomeSourceChip'
import { OneIncomeSourceScreen } from '../components/incomeSources/OneIncomeSourceScreen'
import { ConfirmCard, RecordSummary } from '../components/screen/ConfirmCard'
import { ScreenHeader } from '../components/screen/Screen'
import { deleteIncomeSource, type IncomeSource } from '../incomeSources/api'
import { incomeSourcesBack } from '../incomeSources/presentation'
import { useAfterIncomeSourceChange } from '../incomeSources/useAfterIncomeSourceChange'
import { t } from '../i18n/t'

function Confirmation({ source }: { source: IncomeSource }) {
  const { csrfToken } = useSignedInUser()
  const afterChange = useAfterIncomeSourceChange()
  // An Income Source with Incomes is archived instead: deleting it would rewrite history.
  const willArchive = source.hasRecords
  const label = willArchive ? t('Archivar Fuente') : t('Eliminar Fuente')

  return (
    <>
      <ScreenHeader title={label} back={incomeSourcesBack} />
      <ConfirmCard
        summary={<RecordSummary icon={<IncomeSourceChip sourceKey={source.key} />} title={source.name} />}
        message={
          willArchive
            ? t('Esta Fuente tiene Ingresos; se archivará y conservará su historial. Dejará de ofrecerse para Ingresos nuevos, y sus Ingresos pasados la siguen mostrando.')
            : t('Esta Fuente no tiene Ingresos. Se borrará por completo y no podrás recuperarla.')
        }
        cancel={{ to: incomeSourcesBack.to, label: t('Cancelar') }}
        confirm={{
          label,
          busyLabel: willArchive ? t('Archivando…') : t('Eliminando…'),
          run: () => deleteIncomeSource(source.id, csrfToken),
          onSaved: (removal) => afterChange(removal.result, source),
          failure: t('No pudimos completar el cambio. Inténtalo de nuevo.'),
        }}
      />
    </>
  )
}

/** Delete screen of an Income Source: removes one without Incomes, archives one that has them. */
export function IncomeSourceArchive() {
  return (
    <OneIncomeSourceScreen title={t('Eliminar Fuente de ingreso')}>
      {(source) => <Confirmation source={source} />}
    </OneIncomeSourceScreen>
  )
}
