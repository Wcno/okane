import { ChevronDown, ListFilter } from 'lucide-react'
import { formatDay, lastDayOfMonth, todayInPanama } from '../../lib/dates'
import { useRef, useState } from 'react'
import type { Account } from '../../accounts/api'
import { isOffered, UNASSIGNED_NAME, useSourceCatalog } from '../../incomeSources/catalog'
import {
  MOVEMENT_TYPES,
  isMovementType,
  onlyIncomes,
  type IncomeSourceFilter,
  type MovementFilter,
  type MovementType,
} from '../../movements/api'
import { movementTypeFilterNames, PERIOD_REVERSED } from '../../movements/presentation'
import { INVESTMENT_TYPES, INVESTMENTS, investmentChoice, sameTypes } from '../../movements/views'
import { smallSecondaryButtonClassName } from '../buttons'
import { SelectField } from '../SelectField'
import { TextField } from '../TextField'
import { cardClassName } from '../screen/Screen'
import { t } from '../../i18n/t'

/** What the type select shows for the types chosen: one type, the investments or all. */
const typeChoice = (types: MovementType[]) =>
  types.length === 1 ? types[0] : sameTypes(types, INVESTMENT_TYPES) ? INVESTMENTS : ''

const typesOfChoice = (choice: string): MovementType[] =>
  choice === INVESTMENTS ? INVESTMENT_TYPES : isMovementType(choice) ? [choice] : []

const displayDay = (day: string) => {
  const timestamp = Date.parse(day + 'T00:00:00Z')
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().startsWith(day) ? formatDay(day) : day
}

const sourceChoice = (source: IncomeSourceFilter | null) => (source === null ? '' : String(source))

const sourceOfChoice = (choice: string): IncomeSourceFilter | null =>
  choice === '' ? null : choice === 'none' ? 'none' : Number(choice)

/** The filters of the Movements view: type, Account, an inclusive period and, for Incomes, their Source. */
export function MovementFilters({
  compact,
  filter,
  accounts,
  canClear,
  onChange,
  onClear,
}: {
  compact: boolean
  filter: MovementFilter
  accounts: Account[]
  /** Whether the filter differs from what the address starts with. */
  canClear: boolean
  onChange: (filter: MovementFilter) => void
  onClear: () => void
}) {
  const section = useRef<HTMLElement>(null)
  const reversed = filter.from !== '' && filter.to !== '' && filter.from > filter.to
  const sources = useSourceCatalog()
  const [expanded, setExpanded] = useState(false)
  const open = expanded || reversed
  const type = typeChoice(filter.types)
  const month = todayInPanama().slice(0, 7)
  const dates =
    filter.from === month + '-01' && filter.to === lastDayOfMonth(month)
      ? t('Este mes')
      : [filter.from && displayDay(filter.from), filter.to && displayDay(filter.to)].filter(Boolean).join(' – ')
  const summary = [
    type === INVESTMENTS
      ? investmentChoice
      : filter.types.map((value) => movementTypeFilterNames[value]).join(', ') || t('Todos los tipos'),
    filter.accountId === null
      ? t('Todas las cuentas')
      : (accounts.find((a) => a.id === filter.accountId)?.name ?? t('Cuenta seleccionada')),
    filter.incomeSource === null
      ? null
      : filter.incomeSource === 'none'
        ? UNASSIGNED_NAME
        : (sources.find((s) => s.id === filter.incomeSource)?.name ?? t('Fuente seleccionada')),
    dates ? (!filter.from ? `${t('Hasta')} ` : !filter.to ? `${t('Desde')} ` : '') + dates : t('Todas las fechas'),
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <section
      ref={section}
      aria-label={t('Filtros')}
      className={`${cardClassName} min-w-0 max-w-[44rem] xl:sticky xl:top-6 ${compact ? 'max-sm:p-3' : ''}`}
    >
      {compact && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls="movement-filter-fields"
          aria-disabled={reversed}
          onClick={() => !reversed && setExpanded(!expanded)}
          className="flex min-h-11 w-full items-center gap-3 text-left sm:hidden"
        >
          <ListFilter aria-hidden="true" size={19} className="shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{t('Filtros')}</span>
            <span className="block text-xs leading-5 text-ink-2 wrap-anywhere">{summary}</span>
          </span>
          <ChevronDown aria-hidden="true" size={18} className={open ? 'rotate-180' : ''} />
        </button>
      )}
      <div id="movement-filter-fields" className={compact ? (open ? 'max-sm:mt-3' : 'max-sm:hidden') : ''}>
        <h2 className="mb-4 hidden items-center gap-2 text-[1.08rem] font-semibold xl:flex">
          <ListFilter size={19} className="text-primary" aria-hidden="true" />
          {t('Filtros')}
        </h2>
        <div className="flex flex-col gap-x-3 gap-y-4 min-[380px]:grid min-[380px]:grid-cols-2 sm:gap-x-4 xl:flex">
          <SelectField
            id="movement-type"
            label={t('Tipo')}
            value={typeChoice(filter.types)}
            onChange={(value) => onChange({ ...filter, types: typesOfChoice(value) })}
          >
            <option value="">{t('Todos los tipos')}</option>
            {MOVEMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {movementTypeFilterNames[type]}
              </option>
            ))}
            <option value={INVESTMENTS}>{investmentChoice}</option>
          </SelectField>
          <SelectField
            id="movement-account"
            label={t('Cuenta')}
            value={filter.accountId === null ? '' : String(filter.accountId)}
            onChange={(value) => onChange({ ...filter, accountId: value === '' ? null : Number(value) })}
          >
            <option value="">{t('Todas las Cuentas')}</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
                {account.archivedAt === null ? '' : ` ${t('(archivada)')}`}
              </option>
            ))}
          </SelectField>
          {onlyIncomes(filter.types) && (
            <SelectField
              id="movement-source"
              label={t('Fuente de ingreso')}
              value={sourceChoice(filter.incomeSource)}
              onChange={(value) => onChange({ ...filter, incomeSource: sourceOfChoice(value) })}
            >
              <option value="">{t('Todas las Fuentes')}</option>
              {sources.map((source) => (
                <option key={source.id} value={source.id}>
                  {source.name}
                  {isOffered(source) ? '' : ` ${t('(archivada)')}`}
                </option>
              ))}
              <option value="none">{UNASSIGNED_NAME}</option>
            </SelectField>
          )}
          <TextField
            id="movement-from"
            label={t('Desde')}
            type="date"
            value={filter.from}
            onChange={(event) => onChange({ ...filter, from: event.target.value })}
          />
          <TextField
            id="movement-to"
            label={t('Hasta')}
            type="date"
            value={filter.to}
            errors={reversed ? [PERIOD_REVERSED] : undefined}
            onChange={(event) => onChange({ ...filter, to: event.target.value })}
          />
        </div>
        {canClear && (
          <button
            type="button"
            className={`${smallSecondaryButtonClassName} mt-4`}
            onClick={() => {
              onClear()
              // The button leaves with the filters, so the keyboard goes to the first one.
              section.current?.querySelector<HTMLElement>('select, input')?.focus()
            }}
          >
            {t('Quitar filtros')}
          </button>
        )}
      </div>
    </section>
  )
}
