import type { IncomeSourceErrors, IncomeSourceInput } from './api'
import { t } from '../i18n/t'

export const NAME_MAX_LENGTH = 40

/** What the form holds while the User types. */
export interface IncomeSourceDraft {
  name: string
}

const NAME_REQUIRED = t('Escribe el nombre de la Fuente de ingreso.')
const NAME_TOO_LONG = t('El nombre puede tener hasta {max} caracteres.', { max: NAME_MAX_LENGTH })

export type IncomeSourceOutcome = { ok: true; value: IncomeSourceInput } | { ok: false; errors: IncomeSourceErrors }

/** Checks what the browser can know before sending; api-service has the last word, repeated names included. */
export function validateIncomeSource(draft: IncomeSourceDraft): IncomeSourceOutcome {
  const name = draft.name.split(/\s+/).filter(Boolean).join(' ')
  if (name === '') return { ok: false, errors: { name: [NAME_REQUIRED] } }
  if (name.length > NAME_MAX_LENGTH) return { ok: false, errors: { name: [NAME_TOO_LONG] } }
  return { ok: true, value: { name } }
}
