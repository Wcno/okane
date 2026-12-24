import { useExpenseAccounts } from '../expenses/useExpenseAccounts'
import { chooseDefaultAccount } from '../expenses/form'
import { useSignedInUser } from '../auth/context'
import { RecurringPaymentEditor } from '../components/recurringPayments/RecurringPaymentEditor'
import { NeedsAnAccountCard } from '../components/record/NeedsAnAccount'
import { Pending, ScreenHeader } from '../components/screen/Screen'
import { offeredAccounts } from '../accounts/presentation'
import { todayInPanama } from '../lib/dates'
import { createRecurringPayment } from '../recurringPayments/api'
import {
  NEEDS_AN_ACCOUNT_FOR_RULES,
  recurringPaymentsBack,
  ruleTitle,
} from '../recurringPayments/presentation'
import { useAfterRecurringPaymentChange } from '../recurringPayments/useAfterRecurringPaymentChange'
import { t } from '../i18n/t'

/** Creates a rule: amount, Category, Account and the day of the month; it starts today. */
export function RecurringPaymentCreate() {
  const { csrfToken } = useSignedInUser()
  const { afterRuleChange } = useAfterRecurringPaymentChange()
  const { state, retry } = useExpenseAccounts()

  return (
    <>
      <ScreenHeader
        title={t('Nuevo pago recurrente')}
        back={recurringPaymentsBack}
        intro={t('Cada mes se reserva este dinero, sin tocar tu Saldo, hasta que confirmes que lo pagaste.')}
      />
      {state.status !== 'ready' ? (
        <Pending state={state} retry={retry} loading={t('Cargando tus Cuentas…')} />
      ) : offeredAccounts(state.value.accounts).length === 0 ? (
        <NeedsAnAccountCard text={NEEDS_AN_ACCOUNT_FOR_RULES} />
      ) : (
        <RecurringPaymentEditor
          idPrefix="rule"
          isNew
          initial={{
            description: '',
            amount: '',
            categoryId: null,
            accountId: chooseDefaultAccount(state.value.accounts, state.value.lastUsed),
            dayOfMonth: '',
            startDate: todayInPanama(),
          }}
          accounts={offeredAccounts(state.value.accounts)}
          save={(rule) => createRecurringPayment(rule, csrfToken)}
          onSaved={(rule) => afterRuleChange('created', ruleTitle(rule), rule.amount)}
          submitLabel={t('Crear pago recurrente')}
          submittingLabel={t('Creando…')}
        />
      )}
    </>
  )
}
