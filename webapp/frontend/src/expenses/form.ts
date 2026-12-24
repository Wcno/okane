import type { Account } from '../accounts/api'
import { checkRecord, type RecordDraft, type RecordWording } from '../lib/recordForm'
import type { ExpenseErrors, ExpenseInput } from './api'
import { t } from '../i18n/t'

/** What the form holds while the User types. */
export interface ExpenseDraft extends RecordDraft {
  categoryId: number | null
  fromReservation?: boolean
}

const CATEGORY_REQUIRED = t('Elige la Categoría del gasto.')
const wording: RecordWording = {
  accountRequired: t('Elige la Cuenta de la que salió el dinero.'),
  dateInvalid: t('Elige la fecha del gasto.'),
}

export type ExpenseOutcome = { ok: true; expense: ExpenseInput } | { ok: false; errors: ExpenseErrors }

/** Checks what the browser can know before sending; api-service has the last word. */
export function validateExpense(draft: ExpenseDraft, context: { accounts: Account[] }): ExpenseOutcome {
  const { errors, amount, account, description } = checkRecord(draft, context.accounts, wording, !draft.fromReservation)
  const expenseErrors: ExpenseErrors = { ...errors }
  if (draft.categoryId === null) expenseErrors.categoryId = [CATEGORY_REQUIRED]

  if (Object.keys(expenseErrors).length > 0 || amount === null || draft.categoryId === null || account === undefined) {
    return { ok: false, errors: expenseErrors }
  }
  return {
    ok: true,
    expense: { amount, categoryId: draft.categoryId, accountId: account.id, date: draft.date, description },
  }
}

/** The Account a new Expense starts on: the last one used, if it is still offered. */
export function chooseDefaultAccount(offered: Account[], lastUsedAccountId: number | null): number | null {
  const lastUsed = offered.find((account) => account.id === lastUsedAccountId)
  return (lastUsed ?? offered.find(account => account.type === 'spending') ?? offered[0])?.id ?? null
}
