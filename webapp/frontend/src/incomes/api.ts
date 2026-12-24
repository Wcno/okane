import { readJson, write, type FieldErrors, type Outcome } from '../lib/http'
import type { RecordField } from '../lib/recordForm'
import { t } from '../i18n/t'

/** An Income as api-service describes it. The amount stays a decimal string. */
export interface Income {
  id: number
  amount: string
  accountId: number
  /** Where the money came from; null is «Sin fuente». It never changes a Balance. */
  incomeSourceId: number | null
  date: string
  description: string
}

/** What registering or correcting an Income sends: every field, the date included. */
export type IncomeInput = Omit<Income, 'id'>

/** The fields of an Income's form: those of every record of money, and its Income Source. */
export type IncomeField = RecordField | 'incomeSourceId'

export type IncomeErrors = FieldErrors<IncomeField>

const LIST_FAILED = t('Okane no pudo consultar tus ingresos. Espera un momento e inténtalo de nuevo.')
const INCOME_GONE = t('Este ingreso ya no existe. Vuelve a tus ingresos para ver la lista al día.')
const INCOME_OR_ACCOUNT_GONE =
  t('No encontramos este ingreso, la Cuenta o la Fuente elegida. Vuelve a tus ingresos para ver la lista al día.')


interface IncomeBody {
  id: number
  amount: string
  account_id: number
  income_source_id: number | null
  date: string
  description: string
}

const toIncome = (body: IncomeBody): Income => ({
  id: body.id,
  amount: body.amount,
  accountId: body.account_id,
  incomeSourceId: body.income_source_id,
  date: body.date,
  description: body.description,
})

const toBody = (income: IncomeInput) => ({
  amount: income.amount,
  account_id: income.accountId,
  income_source_id: income.incomeSourceId,
  date: income.date,
  description: income.description,
})

const FORM_FIELDS: Record<string, IncomeField> = {
  amount: 'amount',
  account_id: 'accountId',
  income_source_id: 'incomeSourceId',
  date: 'date',
  description: 'description',
}

/** One Income; throws NotFoundError when it is not the User's or no longer exists. */
export async function getIncome(id: number): Promise<Income> {
  return toIncome(await readJson<IncomeBody>(`/api/incomes/${id}`, { failed: LIST_FAILED, gone: INCOME_GONE }))
}

const readIncome = async (response: Response) => toIncome(await response.json())

export function createIncome(income: IncomeInput, csrfToken: string): Promise<Outcome<Income, IncomeField>> {
  return write({
    method: 'POST',
    path: '/api/incomes',
    csrfToken,
    body: toBody(income),
    fields: FORM_FIELDS,
    gone: t('La Cuenta o la Fuente elegida ya no existe. Elige otra para registrar el ingreso.'),
    read: readIncome,
  })
}

export function updateIncome(id: number, income: IncomeInput, csrfToken: string): Promise<Outcome<Income, IncomeField>> {
  return write({
    method: 'PUT',
    path: `/api/incomes/${id}`,
    csrfToken,
    body: toBody(income),
    fields: FORM_FIELDS,
    gone: INCOME_OR_ACCOUNT_GONE,
    read: readIncome,
  })
}

export function deleteIncome(id: number, csrfToken: string): Promise<Outcome<void, IncomeField>> {
  return write({
    method: 'DELETE',
    path: `/api/incomes/${id}`,
    csrfToken,
    gone: INCOME_GONE,
    read: async () => undefined,
  })
}
