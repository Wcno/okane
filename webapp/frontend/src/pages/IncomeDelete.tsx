import type { Account } from '../accounts/api'
import { useSignedInUser } from '../auth/context'
import { IncomeChipOf } from '../components/incomeSources/IncomeSourceChip'
import { OneIncomeScreen } from '../components/incomes/OneIncomeScreen'
import { ConfirmCard, RecordSummary } from '../components/screen/ConfirmCard'
import { ScreenHeader } from '../components/screen/Screen'
import { deleteIncome, type Income } from '../incomes/api'
import { describeIncome, incomesBack } from '../incomes/presentation'
import { useAfterIncomeChange } from '../incomes/useAfterIncomeChange'
import { formatMoney } from '../lib/money'
import { t } from '../i18n/t'

function Confirmation({ income, accounts }: { income: Income; accounts: Account[] }) {
  const { csrfToken } = useSignedInUser()
  const afterChange = useAfterIncomeChange()
  const account = accounts.find((candidate) => candidate.id === income.accountId)
  const { title, details } = describeIncome(income, account?.name, { withDate: true })

  return (
    <>
      <ScreenHeader title={t('Eliminar ingreso')} back={incomesBack} />
      <ConfirmCard
        summary={<RecordSummary icon={<IncomeChipOf sourceId={income.incomeSourceId} />} title={title} details={details} amount={income.amount} />}
        message={
          <>
            {t('Se borrará por completo y no podrás recuperarlo.')}
            {account && ` ${t('El Saldo de {account} bajará {amount}.', { account: account.name, amount: formatMoney(income.amount) })}`}
          </>
        }
        cancel={{ to: incomesBack.to, label: t('Cancelar') }}
        confirm={{
          label: t('Eliminar ingreso'),
          busyLabel: t('Eliminando…'),
          run: () => deleteIncome(income.id, csrfToken),
          onSaved: () => afterChange('deleted', income),
          failure: t('No pudimos eliminar el ingreso. Inténtalo de nuevo.'),
        }}
      />
    </>
  )
}

/** Deletes an Income on its own screen, saying what happens to the Balance first. */
export function IncomeDelete() {
  return (
    <OneIncomeScreen title={t('Eliminar ingreso')}>
      {(income, accounts) => <Confirmation income={income} accounts={accounts} />}
    </OneIncomeScreen>
  )
}
