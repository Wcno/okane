import type { IncomeSource } from './api'
import { t } from '../i18n/t'

export const incomeSourcesBack = { to: '/income-sources', label: t('Fuentes de ingreso') }

/** The Income Sources screen of a month. */
export const incomeSourcesOf = (month: string) => `/income-sources?month=${month}`

/** The Income Sources screen lists the ones in use first and the archived ones apart. */
export function groupIncomeSources(sources: IncomeSource[]) {
  return {
    active: sources.filter((source) => source.archivedAt === null),
    archived: sources.filter((source) => source.archivedAt !== null),
  }
}

/**
 * The archived Income Sources worth a row in a month: the ones that still received
 * something then. The rest only take room; their Incomes are in other months.
 */
export const archivedWithIncome = (archived: IncomeSource[]) =>
  archived.filter((source) => Number(source.monthTotal) !== 0)

/** What happened to an Income Source; the notice says it in Spanish. */
export type IncomeSourceChange = 'created' | 'renamed' | 'archived' | 'deleted'

const changeNotices: Record<IncomeSourceChange, (name: string) => string> = {
  created: (name) => t('Creaste la Fuente de ingreso {name}.', { name }),
  renamed: (name) => t('Guardaste los cambios de la Fuente de ingreso {name}.', { name }),
  archived: (name) => t('Archivaste la Fuente de ingreso {name}. Sus Ingresos pasados la siguen mostrando.', { name }),
  deleted: (name) => t('Eliminaste la Fuente de ingreso {name}.', { name }),
}

export const incomeSourceNotice = (change: IncomeSourceChange, source: Pick<IncomeSource, 'name'>) =>
  changeNotices[change](source.name)
