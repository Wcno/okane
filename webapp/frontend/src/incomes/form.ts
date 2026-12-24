import type { Account } from '../accounts/api'
import { checkRecord, type RecordDraft, type RecordWording } from '../lib/recordForm'
import type { IncomeErrors, IncomeInput } from './api'
import { t } from '../i18n/t'

/** What the form holds while the User types; an Income has no Category, and its Income Source is optional. */
export type IncomeDraft = RecordDraft & { incomeSourceId: number | null }

const wording: RecordWording = {
  accountRequired: t('Elige la Cuenta a la que entró el dinero.'),
  dateInvalid: t('Elige la fecha del ingreso.'),
}

export type IncomeOutcome = { ok: true; income: IncomeInput } | { ok: false; errors: IncomeErrors }

/** Checks what the browser can know before sending; api-service has the last word. */
export function validateIncome(draft: IncomeDraft, context: { accounts: Account[] }): IncomeOutcome {
  const { errors, amount, account, description } = checkRecord(draft, context.accounts, wording, true)
  if (Object.keys(errors).length > 0 || amount === null || account === undefined) return { ok: false, errors }
  return {
    ok: true,
    income: { amount, accountId: account.id, incomeSourceId: draft.incomeSourceId, date: draft.date, description },
  }
}

/** Prefer a spending account over savings, matching quick expenses. */
export const defaultAccountId = (offered: Account[]): number | null =>
  (offered.find((account) => account.type === 'spending') ?? offered[0])?.id ?? null
