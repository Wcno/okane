import { MAX_AMOUNT_TEXT, parsePositiveAmount } from '../lib/amount'
import { isMonth } from '../lib/months'
import type { BudgetErrors, BudgetInput } from './api'
import { t } from '../i18n/t'

/** What the form holds while the User types. */
export interface BudgetDraft {
  categoryId: number | null
  month: string
  amount: string
}

const AMOUNT_TOO_LARGE = t('El monto es demasiado grande. El máximo es {max}.', { max: MAX_AMOUNT_TEXT })
const AMOUNT_INVALID = t('Escribe un monto mayor que cero, con dos decimales como máximo. Ejemplo: 300.00')
const CATEGORY_REQUIRED = t('Elige la Categoría del Presupuesto.')
const MONTH_INVALID = t('Elige el mes del Presupuesto.')

export type BudgetOutcome = { ok: true; value: BudgetInput } | { ok: false; errors: BudgetErrors }

/** Checks what the browser can know before sending; api-service has the last word, uniqueness included. */
export function validateBudget(draft: BudgetDraft): BudgetOutcome {
  const errors: BudgetErrors = {}
  const parsed = parsePositiveAmount(draft.amount)

  if ('error' in parsed) errors.amount = [parsed.error === 'too-large' ? AMOUNT_TOO_LARGE : AMOUNT_INVALID]
  if (draft.categoryId === null) errors.categoryId = [CATEGORY_REQUIRED]
  if (!isMonth(draft.month)) errors.month = [MONTH_INVALID]

  if (Object.keys(errors).length > 0 || 'error' in parsed || draft.categoryId === null) return { ok: false, errors }
  return { ok: true, value: { categoryId: draft.categoryId, month: draft.month, amount: parsed.amount } }
}
