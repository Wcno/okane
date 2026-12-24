import type { Account } from '../accounts/api'
import { parsePositiveAmount } from '../lib/amount'
import { formatDay, isCalendarDay, lastDayOfMonth, todayInPanama } from '../lib/dates'
import { monthOf, shiftMonth } from '../lib/months'
import {
  AMOUNT_INVALID,
  AMOUNT_TOO_LARGE,
  DESCRIPTION_MAX_LENGTH,
  DESCRIPTION_TOO_LONG,
  checkRecord,
  type RecordWording,
} from '../lib/recordForm'
import type { Validated } from '../lib/useRecordForm'
import type {
  Confirmation,
  ConfirmationField,
  RecurringPaymentField,
  RecurringPaymentInput,
} from './api'
import { t } from '../i18n/t'

/** What the form of a rule holds while the User types. */
export interface RecurringPaymentDraft {
  description: string
  amount: string
  categoryId: number | null
  accountId: number | null
  /** Typed as text so an empty or half-typed day is not a number yet. */
  dayOfMonth: string
  startDate: string
}

const DAY_OF_MONTH = /^\d{1,2}$/

/** The day of the month typed, or null while it is not one from 1 to 31. */
function typedDay(text: string): number | null {
  const day = DAY_OF_MONTH.test(text.trim()) ? Number(text.trim()) : 0
  return day >= 1 && day <= 31 ? day : null
}

const MAX_MONTHS_BACK = 12

/** The first day a rule may start on: every month since then gets a reservation, so an older one is a slip. */
export const earliestStart = (today = todayInPanama()) => `${shiftMonth(monthOf(today), -MAX_MONTHS_BACK)}-01`

/** How many reservations a new rule creates at once, this month's included; 0 while the draft cannot be saved. */
export function reservationsUntilNow(draft: Pick<RecurringPaymentDraft, 'dayOfMonth' | 'startDate'>): number {
  const day = typedDay(draft.dayOfMonth)
  const thisMonth = monthOf(todayInPanama())
  if (day === null || !isCalendarDay(draft.startDate) || draft.startDate < earliestStart()) return 0
  let count = 0
  for (let month = monthOf(draft.startDate); month <= thisMonth; month = shiftMonth(month, 1)) {
    const last = lastDayOfMonth(month)
    const due = `${month}-${String(day).padStart(2, '0')}`
    if ((due < last ? due : last) >= draft.startDate) count += 1
  }
  return count
}

/**
 * Checks what the browser can know before sending; api-service has the last
 * word. `accounts` are the ones the rule may name. A rule may start in the future,
 * and keep the `currentStart` it already had however old it is.
 */
export function validateRecurringPayment(
  draft: RecurringPaymentDraft,
  context: { accounts: Account[]; currentStart?: string },
): Validated<RecurringPaymentInput, RecurringPaymentField> {
  const errors: Partial<Record<RecurringPaymentField, string[]>> = {}
  const parsed = parsePositiveAmount(draft.amount)
  const description = draft.description.trim()
  const account = context.accounts.find((candidate) => candidate.id === draft.accountId)
  const day = typedDay(draft.dayOfMonth)

  if ('error' in parsed) errors.amount = [parsed.error === 'too-large' ? AMOUNT_TOO_LARGE : AMOUNT_INVALID]
  if (draft.categoryId === null) errors.categoryId = [t('Elige la Categoría del pago.')]
  if (account === undefined) errors.accountId = [t('Elige la Cuenta de la que sale el pago.')]
  if (day === null) errors.dayOfMonth = [t('Escribe un día del mes entre 1 y 31.')]
  if (!isCalendarDay(draft.startDate)) errors.startDate = [t('Elige desde qué fecha se reserva el pago.')]
  else if (draft.startDate !== context.currentStart && draft.startDate < earliestStart()) {
    errors.startDate = [
      t('Un pago recurrente puede empezar hasta {months} meses atrás. Elige una fecha desde el {earliest}.', {
        months: MAX_MONTHS_BACK,
        earliest: formatDay(earliestStart()),
      }),
    ]
  }
  if (description.length > DESCRIPTION_MAX_LENGTH) errors.description = [DESCRIPTION_TOO_LONG]

  if (
    Object.keys(errors).length > 0 ||
    'error' in parsed ||
    draft.categoryId === null ||
    account === undefined ||
    day === null
  ) {
    return { ok: false, errors }
  }
  return {
    ok: true,
    value: {
      description,
      amount: parsed.amount,
      accountId: account.id,
      categoryId: draft.categoryId,
      dayOfMonth: day,
      startDate: draft.startDate,
    },
  }
}

/** What the confirmation form holds while the User types. */
export interface ConfirmationDraft {
  amount: string
  accountId: number | null
  date: string
}

const confirmationWording: RecordWording = {
  accountRequired: t('Elige la Cuenta de la que salió el dinero.'),
  dateInvalid: t('Elige el día en que pagaste.'),
}

/**
 * The real payment: it is checked like any Expense, and its day is never
 * before the reservation began. "Today" is the Panama day when the User presses the button.
 */
export function validateConfirmation(
  draft: ConfirmationDraft,
  context: { accounts: Account[]; reservedFrom: string },
): Validated<Confirmation, ConfirmationField> {
  const { errors, amount, account } = checkRecord({ ...draft, description: '' }, context.accounts, confirmationWording)
  if (errors.date === undefined && draft.date < context.reservedFrom) {
    errors.date = [t('La fecha no puede ser anterior a la entrada de la reserva ({reservedFrom}).', { reservedFrom: formatDay(context.reservedFrom) })]
  }
  if (Object.keys(errors).length > 0 || amount === null || account === undefined) return { ok: false, errors }
  return { ok: true, value: { amount, accountId: account.id, date: draft.date } }
}
