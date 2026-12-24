import { categoryById } from '../categories/catalog'
import { formatDay, todayInPanama } from '../lib/dates'
import { sumAmounts } from '../lib/decimal'
import type { RecurringPayment, RecurringPaymentOccurrence } from './api'
import { t } from '../i18n/t'

export const recurringPaymentsBack = { to: '/recurring-payments', label: t('Pagos recurrentes') }

/** What a rule is called: its description, else its Category. */
export const ruleTitle = (rule: Pick<RecurringPayment, 'description' | 'categoryId'>) =>
  rule.description || categoryById(rule.categoryId).name

/** What an occurrence is called: the description it was reserved with, else its Category. */
export const occurrenceTitle = (occurrence: Pick<RecurringPaymentOccurrence, 'description' | 'categoryId'>) =>
  occurrence.description || categoryById(occurrence.categoryId).name

/** A rule as a row of the list: the title, and what is known about it. */
export function describeRule(rule: RecurringPayment, accountName: string | undefined) {
  const category = categoryById(rule.categoryId).name
  const details = [rule.description && category, accountName, t('Día {dayOfMonth} de cada mes', { dayOfMonth: rule.dayOfMonth })]
  return { title: ruleTitle(rule), details: details.filter(Boolean).join(' · ') }
}

/** The occurrences still reserving money: pending and overdue, the oldest due first. */
export function unresolved(occurrences: RecurringPaymentOccurrence[]): RecurringPaymentOccurrence[] {
  return occurrences
    .filter((occurrence) => occurrence.status === 'pending' || occurrence.status === 'overdue')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id - b.id)
}

/** The occurrences already answered, the latest due first. */
export function resolved(occurrences: RecurringPaymentOccurrence[]): RecurringPaymentOccurrence[] {
  return occurrences
    .filter((occurrence) => occurrence.status === 'confirmed' || occurrence.status === 'cancelled')
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate) || b.id - a.id)
}

/** What cancelling every pending reservation of a rule releases: how many, how much and between which due days. */
export function describePending(rule: RecurringPayment) {
  const pending = unresolved(rule.occurrences)
  const first = pending.at(0)
  const last = pending.at(-1)
  return {
    count: pending.length,
    total: sumAmounts(pending.map((occurrence) => occurrence.amount)),
    span: first && last ? t('Del {first} al {last}', { first: formatDay(first.dueDate), last: formatDay(last.dueDate) }) : '',
  }
}

/** Every occurrence of every rule, each once. */
export function allOccurrences(rules: RecurringPayment[]): RecurringPaymentOccurrence[] {
  const seen = new Map<number, RecurringPaymentOccurrence>()
  for (const rule of rules) for (const occurrence of rule.occurrences) seen.set(occurrence.id, occurrence)
  return [...seen.values()]
}

/** "Vence 5 nov 2026", or "Venció 5 nov 2026" once the day is past, whatever became of the reservation. */
export function dueText(occurrence: Pick<RecurringPaymentOccurrence, 'dueDate'>, today = todayInPanama()): string {
  const day = formatDay(occurrence.dueDate)
  return occurrence.dueDate < today ? t('Venció {day}', { day }) : t('Vence {day}', { day })
}

export const STATUS_LABELS: Record<RecurringPaymentOccurrence['status'], string> = {
  pending: t('Pendiente'),
  overdue: t('Vencido'),
  confirmed: t('Pagado'),
  cancelled: t('Cancelado'),
}

/** Why the screens that create a rule ask for an Account first. */
export const NEEDS_AN_ACCOUNT_FOR_RULES =
  t('Un pago recurrente sale de una Cuenta de gastos o de ahorro. Crea la que usas para pagar y vuelve aquí.')
