import { useCallback, useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import type { Account } from '../accounts/api'
import { offeredAccounts } from '../accounts/presentation'
import { useAccounts } from '../accounts/useAccounts'
import { smallSecondaryButtonClassName } from '../components/buttons'
import { ExcelButton } from '../components/ExcelButton'
import { CategoryChip } from '../components/expenses/CategoryChip'
import { IncomeChipOf } from '../components/incomeSources/IncomeSourceChip'
import { TradeChip } from '../components/investments/TradeChip'
import { filterKey, hasAddressFilter as namesFilter, readFilter, writeFilter } from '../components/movements/address'
import { MovementFilters } from '../components/movements/MovementFilters'
import { DayFeed, type FeedGroup } from '../components/record/DayFeed'
import { RecordRow } from '../components/screen/RecordRow'
import { EmptyState, NoticeBanner, Pending, ScreenHeader } from '../components/screen/Screen'
import { TransferChip } from '../components/transfers/TransferChip'
import { todayInPanama } from '../lib/dates'
import { useScreenNotice } from '../lib/notice'
import { useRecordFeed } from '../lib/useRecordFeed'
import { exportMovements } from '../movements/export'
import { MOVEMENT_TYPES, listMovements, movementKey, onlyIncomes, type Movement, type MovementFilter } from '../movements/api'
import { describeMovement, movementTypeFilterNames } from '../movements/presentation'
import { useMovementsRevision } from '../movements/revision'
import { movementViews, sameTypes, type Create, type MovementViewName, type Need } from '../movements/views'
import { INITIAL_PREFERENCES, movementFilterOf, type Preferences } from '../preferences/api'
import { usePreferences } from '../preferences/usePreferences'
import { transferAccounts } from '../transfers/presentation'
import { t } from '../i18n/t'

const rowId = (movement: Movement) => `movement-${movementKey(movement)}`

function Chip({ movement }: { movement: Movement }) {
  switch (movement.type) {
    case 'expense':
      return <CategoryChip categoryId={movement.record.categoryId} />
    case 'income':
      return <IncomeChipOf sourceId={movement.record.incomeSourceId} />
    case 'transfer':
      return <TransferChip />
    default:
      return <TradeChip kind={movement.type} />
  }
}

function Row({ movement, accounts }: { movement: Movement; accounts: Map<number, Account> }) {
  const { title, details, amount, to, action } = describeMovement(movement, accounts)
  return (
    <RecordRow
      id={rowId(movement)}
      to={to}
      action={action}
      icon={<Chip movement={movement} />}
      title={title}
      details={details}
      amount={amount}
      signed={movement.type !== 'transfer'}
    />
  )
}

const isReversed = (filter: MovementFilter) => filter.from !== '' && filter.to !== '' && filter.from > filter.to

const EMPTY_PAGE = { records: [], total: 0, nextPage: null }

/** "transacciones-de-inversion": the title of the view as a file name. */
const exportFilename = (title: string) =>
  title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** The records split under one heading per type, in the order the filter lists the types. */
function groupByType(movements: Movement[]): FeedGroup<Movement>[] {
  return MOVEMENT_TYPES.map((type) => ({
    key: `type-${type}`,
    heading: movementTypeFilterNames[type],
    records: movements.filter((movement) => movement.type === type),
  })).filter((group) => group.records.length > 0)
}

/**
 * Every record of the User, whatever its kind, newest first. `/movements` shows
 * them all, starting from the User's preferences; the older route of each kind
 * shows the same screen with its type chosen. The filter lives in the address.
 */
function MovementsView({ view, preferences }: { view: MovementViewName; preferences: Preferences | null }) {
  const preset = movementViews[view]
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const search = params.toString()
  // An address that names a filter prevails over the preferences, which never reach the routes of one kind.
  const hasAddressFilter = namesFilter(params)
  const today = todayInPanama()
  const filter = useMemo(() => {
    if (hasAddressFilter || preferences === null) return readFilter(search, preset.types)
    return movementFilterOf(preferences, today)
  }, [search, preset, hasAddressFilter, preferences, today])
  const load = useCallback(
    (page: number) => (isReversed(filter) ? Promise.resolve(EMPTY_PAGE) : listMovements(filter, page)),
    [filter],
  )
  const revision = useMovementsRevision()
  // While another filter loads, the records of the previous one leave instead of standing for it.
  const query = filterKey(filter)
  const { state, retry, showMore } = useRecordFeed(load, revision, movementKey, query)
  const accounts = useAccounts()
  const notice = useScreenNotice()?.notice ?? null
  const known = accounts.state.status === 'ready' ? accounts.state.value : []
  const byId = new Map(known.map((account) => [account.id, account]))
  const loading = accounts.state.status !== 'ready'
  const can: Record<Need, boolean> = {
    money: loading || offeredAccounts(known).length > 0,
    transfers: loading || transferAccounts(known).length >= 2,
  }
  const allowed = (create: Create) => create.needs === undefined || can[create.needs]
  const hasRecords = state.status === 'ready' && state.value.records.length > 0
  const atRest = !hasAddressFilter
  const startsFromPreferences = preferences !== null && atRest && preferences.period !== 'all'
  const onlyThisMonth =
    preferences !== null &&
    preferences.period === 'current_month' &&
    preferences.accountId === null &&
    preferences.movementType === null
  const first = allowed(preset.first.create)
    ? preset.first.create
    : (preset.first.withoutAccount ?? preset.first.create)
  const note = 'note' in first ? first.note : undefined
  // With nothing registered, the empty state already asks for the first record.
  const headerAction = preset.create && allowed(preset.create) && hasRecords ? preset.create : undefined
  const others = preset.others.filter(allowed)

  const change = (changed: MovementFilter) => {
    // The Income Source only filters Incomes; choosing another type lets it go.
    const next = onlyIncomes(changed.types) ? changed : { ...changed, incomeSource: null }
    // Another type is another screen: the older routes only open their own kind.
    if (view !== 'all' && !sameTypes(next.types, preset.types)) {
      navigate(`/movements?${writeFilter(next)}`, { replace: true })
    } else if (view === 'all') {
      setParams(writeFilter(next), { replace: true })
    } else {
      // An older route already shows every Account and day of its kind, never the preferences.
      setParams(writeFilter({ ...next, types: [] }, { explicit: false }), { replace: true })
    }
  }

  return (
    <>
      <ScreenHeader title={preset.title} intro={preset.intro} action={headerAction} />

      {others.length > 0 && (hasRecords || view === 'all') && (
        <div className="mb-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:mb-6">
          {others.map((create) => (
            <Link key={create.to} to={create.to} className={`${smallSecondaryButtonClassName} justify-center text-center max-sm:px-1 max-sm:text-[0.86rem]`}>
              {create.label}
            </Link>
          ))}
        </div>
      )}

      <NoticeBanner notice={notice} className="max-w-[44rem]" />

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_44rem] xl:gap-5">
        <MovementFilters
          compact={view === 'all'}
          filter={filter}
          accounts={known}
          canClear={!atRest}
          onChange={change}
          onClear={() => setParams({}, { replace: true })}
        />

        {state.status !== 'ready' ? (
          <Pending state={state} retry={retry} loading={preset.loading} />
        ) : state.value.records.length === 0 ? (
          <EmptyState
            icon={preset.icon}
            title={
              startsFromPreferences
                ? onlyThisMonth
                  ? t('Aún no hay movimientos este mes')
                  : t('Ningún movimiento coincide con tus preferencias')
                : atRest
                  ? preset.empty.title
                  : t('Ningún movimiento coincide con estos filtros')
            }
            text={
              startsFromPreferences
                ? t('Tu vista empieza con tus preferencias. Cambia los filtros aquí o en Preferencias para ver otros movimientos.')
                : atRest
                  ? (note ?? preset.empty.text)
                  : t('Prueba con otro tipo, otra Cuenta, otra Fuente u otro período.')
            }
            action={{ to: first.to, label: first.label }}
          />
        ) : (
          <div className="min-w-0">
            <div className="mb-3">
              {/* Every page the filter matches, not only the ones shown. */}
              <ExcelButton filename={exportFilename(preset.title)} sheets={() => exportMovements(filter, byId)} />
            </div>
            <DayFeed
              feed={state.value}
              showMore={showMore}
              rowId={rowId}
              row={(movement) => <Row key={movementKey(movement)} movement={movement} accounts={byId} />}
              countText={(shown, total) => t('Mostrando {shown} de {total} {noun}.', { shown, total, noun: preset.noun })}
              groupBy={preferences?.grouping === 'type' ? groupByType : undefined}
            />
          </div>
        )}
      </div>
    </>
  )
}

/** The main screen waits for the preferences it starts from, but never depends on them. */
function MovementsWithPreferences() {
  const { state, retry } = usePreferences()
  if (state.status === 'loading') return <Pending state={state} retry={retry} loading={t('Cargando tus movimientos…')} />
  return <MovementsView view="all" preferences={state.status === 'ready' ? state.value : INITIAL_PREFERENCES} />
}

export function Movements({ view = 'all' }: { view?: MovementViewName }) {
  return view === 'all' ? <MovementsWithPreferences /> : <MovementsView view={view} preferences={null} />
}
