import { isCalendarDay } from '../../lib/dates'
import { isMovementType, onlyIncomes, type IncomeSourceFilter, type MovementFilter, type MovementType } from '../../movements/api'

/** The parameters of the address that name a filter; any of them sets the preferences aside. */
const FILTER_PARAMS = ['type', 'account', 'from', 'to', 'source']

/**
 * The type the address names when the User chose every value: every type,
 * every Account and every day. Without it that choice would write an empty
 * address, which means "start from the preferences".
 */
export const EVERY_TYPE = 'all'

const dayParam = (text: string | null) => (text !== null && isCalendarDay(text) ? text : '')

/** The `source` of the address: an Income Source id, or `none` for the Incomes without one. */
function sourceParam(text: string | null): IncomeSourceFilter | null {
  if (text === 'none') return 'none'
  return text !== null && /^[1-9]\d*$/.test(text) ? Number(text) : null
}

/** Whether the address names a filter of its own, which prevails over the preferences. */
export const hasAddressFilter = (params: URLSearchParams) => FILTER_PARAMS.some((name) => params.has(name))

/** The filter an address names; the types of `preset` when it names none (or names every type on its own route). */
export function readFilter(search: string, preset: MovementType[]): MovementFilter {
  const params = new URLSearchParams(search)
  const account = params.get('account')
  const named = params.getAll('type').filter(isMovementType)
  const types = named.length > 0 ? named : preset
  return {
    types,
    accountId: account !== null && /^[1-9]\d*$/.test(account) ? Number(account) : null,
    from: dayParam(params.get('from')),
    to: dayParam(params.get('to')),
    incomeSource: onlyIncomes(types) ? sourceParam(params.get('source')) : null,
  }
}

/**
 * The address of a filter the User chose. When every value is "all", `explicit`
 * still names it, so the choice prevails over the preferences; an older route,
 * which never starts from them, leaves it out.
 */
export function writeFilter(filter: MovementFilter, { explicit = true } = {}): URLSearchParams {
  const params = new URLSearchParams()
  for (const type of filter.types) params.append('type', type)
  if (filter.accountId !== null) params.set('account', String(filter.accountId))
  if (filter.from) params.set('from', filter.from)
  if (filter.to) params.set('to', filter.to)
  if (filter.incomeSource !== null) params.set('source', String(filter.incomeSource))
  if (explicit && params.size === 0) params.set('type', EVERY_TYPE)
  return params
}

/** A key that changes exactly when the filter asks for other records. */
export const filterKey = (filter: MovementFilter) =>
  JSON.stringify([filter.types, filter.accountId, filter.from, filter.to, filter.incomeSource])
