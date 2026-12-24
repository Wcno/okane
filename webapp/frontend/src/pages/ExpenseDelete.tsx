import type { Account } from '../accounts/api'
import { useSignedInUser } from '../auth/context'
import { CategoryChip } from '../components/expenses/CategoryChip'
import { RecurringOriginNote } from '../components/expenses/RecurringOriginNote'
import { OneExpenseScreen } from '../components/expenses/OneExpenseScreen'
import { ConfirmCard, RecordSummary } from '../components/screen/ConfirmCard'
import { ScreenHeader } from '../components/screen/Screen'
import { deleteExpense, type Expense } from '../expenses/api'
import { describeExpense, expensesBack } from '../expenses/presentation'
import { useAfterExpenseChange } from '../expenses/useAfterExpenseChange'
import { formatMoney } from '../lib/money'
import { t } from '../i18n/t'

function Confirmation({ expense, accounts }: { expense: Expense; accounts: Account[] }) {
  const { csrfToken } = useSignedInUser()
  const afterChange = useAfterExpenseChange()
  const account = accounts.find((candidate) => candidate.id === expense.accountId)
  const { title, details } = describeExpense(expense, account?.name, { withDate: true })

  return (
    <>
      <ScreenHeader title={t('Eliminar gasto')} back={expensesBack} />
      {expense.recurringPaymentOccurrenceId !== null && <RecurringOriginNote change="delete" />}
      <ConfirmCard
        summary={
          <RecordSummary
            icon={<CategoryChip categoryId={expense.categoryId} />}
            title={title}
            details={details}
            amount={expense.amount}
          />
        }
        message={
          <>
            {t('Se borrará por completo y no podrás recuperarlo.')}
            {account &&
              (expense.date < account.openingDate
                ? ` ${t('Es un gasto histórico. El saldo de la cuenta no cambiará.')}`
                : ` ${t('El Saldo de {account} subirá {amount}.', { account: account.name, amount: formatMoney(expense.amount) })}`)}
          </>
        }
        cancel={{ to: '/expenses', label: t('Cancelar') }}
        confirm={{
          label: t('Eliminar gasto'),
          busyLabel: t('Eliminando…'),
          run: () => deleteExpense(expense.id, csrfToken),
          onSaved: () => afterChange('deleted', expense),
          failure: t('No pudimos eliminar el gasto. Inténtalo de nuevo.'),
        }}
      />
    </>
  )
}

/** Deletes an Expense on its own screen, saying what happens to the Balance first. */
export function ExpenseDelete() {
  return (
    <OneExpenseScreen title={t('Eliminar gasto')}>
      {(expense, accounts) => <Confirmation expense={expense} accounts={accounts} />}
    </OneExpenseScreen>
  )
}
