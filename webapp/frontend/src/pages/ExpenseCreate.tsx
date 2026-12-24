import { useSignedInUser } from '../auth/context'
import { ExpenseEditor } from '../components/expenses/ExpenseEditor'
import { NeedsAnAccountCard } from '../components/record/NeedsAnAccount'
import { Pending, ScreenHeader } from '../components/screen/Screen'
import { createExpense } from '../expenses/api'
import { chooseDefaultAccount } from '../expenses/form'
import { NEEDS_AN_ACCOUNT_FOR_EXPENSE, expensesBack } from '../expenses/presentation'
import { useAfterExpenseChange } from '../expenses/useAfterExpenseChange'
import { useExpenseAccounts } from '../expenses/useExpenseAccounts'
import { todayInPanama } from '../lib/dates'
import { t } from '../i18n/t'

/** Registers an Expense: amount, Category and Account; the date starts as today, the Account as the last one used. */
export function ExpenseCreate() {
  const { csrfToken } = useSignedInUser()
  const afterChange = useAfterExpenseChange()
  const { state, retry } = useExpenseAccounts()

  return (
    <>
      <ScreenHeader
        title={t('Nuevo gasto')}
        back={expensesBack}
        intro={t('Anota lo que gastaste. Se descuenta del Saldo de la Cuenta, aunque la deje en negativo.')}
      />
      {state.status !== 'ready' ? (
        <Pending state={state} retry={retry} loading={t('Cargando tus Cuentas…')} />
      ) : state.value.accounts.length === 0 ? (
        <NeedsAnAccountCard text={NEEDS_AN_ACCOUNT_FOR_EXPENSE} />
      ) : (
        <ExpenseEditor
          idPrefix="expense"
          initial={{
            amount: '',
            categoryId: null,
            accountId: chooseDefaultAccount(state.value.accounts, state.value.lastUsed),
            date: todayInPanama(),
            description: '',
          }}
          accounts={state.value.accounts}
          save={(expense) => createExpense(expense, csrfToken)}
          onSaved={(expense) => afterChange('created', expense)}
          submitLabel={t('Registrar gasto')}
          submittingLabel={t('Registrando…')}
          cancelTo="/expenses"
        />
      )}
    </>
  )
}
