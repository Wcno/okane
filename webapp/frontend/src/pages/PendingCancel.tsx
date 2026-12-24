import { useSignedInUser } from '../auth/context'
import { CategoryChip } from '../components/expenses/CategoryChip'
import { OneRecurringPaymentScreen } from '../components/recurringPayments/OneRecurringPaymentScreen'
import { ConfirmCard, RecordSummary } from '../components/screen/ConfirmCard'
import { ScreenHeader } from '../components/screen/Screen'
import { cancelPendingOccurrences, type RecurringPayment } from '../recurringPayments/api'
import { describePending, recurringPaymentsBack, ruleTitle } from '../recurringPayments/presentation'
import { useAfterRecurringPaymentChange } from '../recurringPayments/useAfterRecurringPaymentChange'
import { t } from '../i18n/t'

function Confirmation({ rule }: { rule: RecurringPayment }) {
  const { csrfToken } = useSignedInUser()
  const { afterCancellingPending } = useAfterRecurringPaymentChange()
  const { count, total, span } = describePending(rule)
  const title = ruleTitle(rule)
  const reservations = count === 1 ? t('1 reserva pendiente') : t('{count} reservas pendientes', { count })

  return (
    <>
      <ScreenHeader title={t('Cancelar reservas pendientes')} back={recurringPaymentsBack} />
      <ConfirmCard
        summary={
          <RecordSummary
            icon={<CategoryChip categoryId={rule.categoryId} />}
            title={title}
            details={[reservations, span].filter(Boolean).join(' · ')}
            amount={count > 0 ? total : undefined}
          />
        }
        message={
          count === 0
            ? t('Este pago recurrente no tiene reservas pendientes.')
            : rule.status === 'active'
              ? t('Se cancelan todas, también la de este mes si sigue pendiente. El dinero reservado queda libre y no se registra ningún gasto. El pago se volverá a reservar el mes que viene; si ya no lo quieres, elimínalo también.')
              : t('El dinero reservado queda libre y no se registra ningún gasto. Estas reservas ya no se podrán confirmar.')
        }
        cancel={{ to: recurringPaymentsBack.to, label: count > 0 ? t('Volver') : t('Volver a pagos recurrentes') }}
        confirm={
          count > 0
            ? {
                label: t('Cancelar reservas'),
                busyLabel: t('Cancelando…'),
                run: () => cancelPendingOccurrences(rule.id, csrfToken),
                onSaved: (cancelled) => afterCancellingPending(title, cancelled),
                failure: t('No pudimos cancelar las reservas. Inténtalo de nuevo.'),
              }
            : undefined
        }
      />
    </>
  )
}

/** Releases every pending reservation of a rule at once, for a rule created by mistake. */
export function PendingCancel() {
  return (
    <OneRecurringPaymentScreen title={t('Cancelar reservas pendientes')}>
      {(rule) => <Confirmation key={rule.id} rule={rule} />}
    </OneRecurringPaymentScreen>
  )
}
