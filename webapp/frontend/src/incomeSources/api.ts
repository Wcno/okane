import { readJson, write, type FieldErrors, type Outcome } from '../lib/http'
import { shownName } from '../i18n/initialNames'
import { t } from '../i18n/t'

/**
 * An Income Source of the User, theirs to rename, archive or delete. `key` says which of the
 * initial ones a copy is (it fixes its icon) and is null for the ones they created. Archived
 * ones stay in the list so past Incomes can still name them.
 */
export interface IncomeSource {
  id: number
  name: string
  key: string | null
  /** Some Income refers to it: deleting it archives it instead. */
  hasRecords: boolean
  archivedAt: string | null
  /** What entered in the month asked for, as a decimal string. */
  monthTotal: string
}

/** What entered in one month by Income Source, the Incomes without one apart. */
export interface IncomeSourceMonth {
  month: string
  sources: IncomeSource[]
  unassignedTotal: string
  /** Every Income of the month; the same figure as the Income of the Panel. */
  total: string
}

export interface IncomeSourceInput {
  name: string
}

export type IncomeSourceField = 'name'
export type IncomeSourceErrors = FieldErrors<IncomeSourceField>

const LIST_FAILED = t('Okane no pudo consultar tus Fuentes de ingreso. Espera un momento e inténtalo de nuevo.')
const SOURCE_GONE = t('Esta Fuente de ingreso ya no existe. Vuelve a tus Fuentes para ver la lista al día.')

interface IncomeSourceBody {
  id: number
  name: string
  key: string | null
  has_records: boolean
  archived_at: string | null
  month_total: string
}

interface MonthBody {
  month: string
  results: IncomeSourceBody[]
  unassigned_total: string
  total: string
}

const toSource = (body: IncomeSourceBody): IncomeSource => ({
  id: body.id,
  name: shownName(body.key, body.name),
  key: body.key,
  hasRecords: body.has_records,
  archivedAt: body.archived_at,
  monthTotal: body.month_total,
})

const readSource = async (response: Response) => toSource(await response.json())

const FORM_FIELDS: Record<string, IncomeSourceField> = { name: 'name' }

/** Every Income Source of the User, archived ones included, with what entered in `month` (the current one when omitted). */
export async function listIncomeSources(month?: string): Promise<IncomeSourceMonth> {
  const path = month === undefined ? '/api/income-sources' : `/api/income-sources?month=${month}`
  const body = await readJson<MonthBody>(path, { failed: LIST_FAILED })
  return {
    month: body.month,
    sources: body.results.map(toSource),
    unassignedTotal: body.unassigned_total,
    total: body.total,
  }
}

/** One Income Source; throws NotFoundError when it is not the User's or no longer exists. */
export async function getIncomeSource(id: number): Promise<IncomeSource> {
  return toSource(
    await readJson<IncomeSourceBody>(`/api/income-sources/${id}`, { failed: LIST_FAILED, gone: SOURCE_GONE }),
  )
}

export function createIncomeSource(
  input: IncomeSourceInput,
  csrfToken: string,
): Promise<Outcome<IncomeSource, IncomeSourceField>> {
  return write({
    method: 'POST',
    path: '/api/income-sources',
    csrfToken,
    body: input,
    fields: FORM_FIELDS,
    gone: SOURCE_GONE,
    read: readSource,
  })
}

export function renameIncomeSource(
  id: number,
  input: IncomeSourceInput,
  csrfToken: string,
): Promise<Outcome<IncomeSource, IncomeSourceField>> {
  return write({
    method: 'PUT',
    path: `/api/income-sources/${id}`,
    csrfToken,
    body: input,
    fields: FORM_FIELDS,
    gone: SOURCE_GONE,
    read: readSource,
  })
}

/** What deleting an Income Source did: removed it, or archived it because Incomes refer to it. */
export type SourceRemoval = { result: 'deleted' } | { result: 'archived'; source: IncomeSource }

/** Deletes an Income Source without Incomes; api-service archives one that has them. */
export function deleteIncomeSource(id: number, csrfToken: string): Promise<Outcome<SourceRemoval, IncomeSourceField>> {
  return write({
    method: 'DELETE',
    path: `/api/income-sources/${id}`,
    csrfToken,
    gone: SOURCE_GONE,
    read: async (response): Promise<SourceRemoval> => {
      if (response.status === 204) return { result: 'deleted' }
      return { result: 'archived', source: await readSource(response) }
    },
  })
}
