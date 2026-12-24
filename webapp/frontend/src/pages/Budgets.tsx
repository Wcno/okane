import { PiggyBank } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { hasBudget, type Budget, type BudgetLine } from '../budgets/api'
import { budgetSheets } from '../budgets/export'
import { unbudgetedWithSpending } from '../budgets/presentation'
import { useBudgetMonth } from '../budgets/useBudgetMonth'
import { BudgetRow } from '../components/budgets/BudgetRow'
import { MonthSwitcher } from '../components/budgets/MonthSwitcher'
import { CategoryChip } from '../components/expenses/CategoryChip'
import { ExcelButton } from '../components/ExcelButton'
import { Money } from '../components/Money'
import { RecordRow } from '../components/screen/RecordRow'
import { EmptyState, NoticeBanner, Pending, ScreenHeader, cardClassName } from '../components/screen/Screen'
import { categoryById } from '../categories/catalog'
import { todayInPanama } from '../lib/dates'
import { sumAmounts } from '../lib/decimal'
import { formatMoney } from '../lib/money'
import { isMonth, monthName, monthOf } from '../lib/months'
import { useScreenNotice } from '../lib/notice'
import { t } from '../i18n/t'

function UnbudgetedRow({ line }: { line: BudgetLine }) {
  const name = categoryById(line.categoryId).name
  return (
    <RecordRow
      to={`/budgets/create?month=${line.month}&category=${line.categoryId}`}
      action={t('Crear Presupuesto')}
      icon={<CategoryChip categoryId={line.categoryId} />}
      title={name}
      details={t('Sin Presupuesto · solo lo gastado')}
      amount={line.spent}
    />
  )
}

function Totals({ budgets }: { budgets: Budget[] }) {
  const figures = [
    { label: t('Presupuestado'), value: formatMoney(sumAmounts(budgets.map((budget) => budget.amount))) },
    { label: t('Gastado'), value: formatMoney(sumAmounts(budgets.map((budget) => budget.spent))) },
    { label: t('Restante'), value: <Money amount={sumAmounts(budgets.map((budget) => budget.remaining))} /> },
  ]
  return (
    <section aria-label={t('Resumen del mes')} className="rounded-card border border-primary/15 bg-summary p-4 shadow-card sm:p-6">
      <dl className="grid grid-cols-3 gap-2">
        {figures.map((figure) => (
          <div key={figure.label} className="min-w-0">
            <dt className="text-[0.82rem] font-medium text-ink-2 sm:text-[0.95rem]">{figure.label}</dt>
            <dd className="mt-0.5 wrap-anywhere text-[1.05rem] sm:text-[1.5rem] font-semibold tabular-nums">{figure.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function Month({ budgets, unbudgeted }: { budgets: Budget[]; unbudgeted: BudgetLine[] }) {
  return (
    <div className="max-w-[44rem] space-y-4 lg:space-y-5">
      {budgets.length > 0 && (
        <>
          <Totals budgets={budgets} />
          <section aria-labelledby="budgeted-title" className={cardClassName}>
            <h2 id="budgeted-title" className="text-[1.08rem] font-semibold tracking-[-0.01em]">
              {t('Restante por Categoría')}
            </h2>
            <ul className="mt-3 divide-y divide-line">
              {budgets.map((budget) => (
                <BudgetRow key={budget.id} budget={budget} />
              ))}
            </ul>
          </section>
        </>
      )}
      {unbudgeted.length > 0 && (
        <section aria-labelledby="unbudgeted-title" className={cardClassName}>
          <h2 id="unbudgeted-title" className="text-[1.08rem] font-semibold tracking-[-0.01em]">
            {t('Gastado sin Presupuesto')}
          </h2>
          <ul className="mt-3 divide-y divide-line">
            {unbudgeted.map((line) => (
              <UnbudgetedRow key={line.categoryId} line={line} />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

/** The Budgets of a month and what is left of each: Presupuesto, gastado and Restante by Category. */
function Loaded({ budgets, unbudgeted, month }: { budgets: Budget[]; unbudgeted: BudgetLine[]; month: string }) {
  if (budgets.length === 0 && unbudgeted.length === 0) {
    return (
      <EmptyState
        icon={PiggyBank}
        title={t('Sin Presupuestos en {month}', { month: monthName(month) })}
        text={t('Ponle un límite mensual a una Categoría y verás cuánto te queda a medida que registras gastos.')}
        action={createAction(month)}
      />
    )
  }
  return <Month budgets={budgets} unbudgeted={unbudgeted} />
}

const createAction = (month: string) => ({ to: `/budgets/create?month=${month}`, label: t('Crear un Presupuesto') })

export function Budgets() {
  const [params] = useSearchParams()
  const currentMonth = monthOf(todayInPanama())
  const asked = params.get('month') ?? ''
  const month = isMonth(asked) ? asked : currentMonth
  const { state, retry } = useBudgetMonth(month)
  const notice = useScreenNotice()?.notice ?? null

  const budgets = state.status === 'ready' ? state.value.lines.filter(hasBudget) : []
  const unbudgeted = state.status === 'ready' ? unbudgetedWithSpending(state.value.lines) : []
  const isPopulated = budgets.length > 0 || unbudgeted.length > 0
  const lines = state.status === 'ready' ? state.value.lines : []

  return (
    <>
      <ScreenHeader
        title={t('Presupuestos')}
        intro={t('Cuánto te queda en cada Categoría después de lo gastado y lo comprometido.')}
        action={isPopulated ? { ...createAction(month), label: t('Nuevo Presupuesto'), shortLabel: t('Nuevo') } : undefined}
      />
      <MonthSwitcher month={month} currentMonth={currentMonth} />

      <NoticeBanner notice={notice} className="max-w-[44rem]" />

      {state.status !== 'ready' ? (
        <Pending state={state} retry={retry} loading={t('Cargando tus Presupuestos…')} />
      ) : (
        <>
          {isPopulated && (
            <div className="mb-4 max-w-[44rem]">
              <ExcelButton filename={`presupuestos-${month}`} sheets={() => budgetSheets(month, lines)} />
            </div>
          )}
          <Loaded budgets={budgets} unbudgeted={unbudgeted} month={month} />
        </>
      )}
    </>
  )
}
