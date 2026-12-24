import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { budgetsOf } from '../../budgets/presentation'
import { monthName, shiftMonth } from '../../lib/months'
import { t } from '../../i18n/t'

const stepClassName =
  'grid size-[44px] place-items-center rounded-full border border-primary/40 bg-surface text-primary transition-colors duration-150 hover:bg-selected'

/**
 * Moves a monthly screen from month to month; past months stay reachable. It serves the
 * Budgets unless a screen names its own `label` and address of a month.
 */
export function MonthSwitcher({
  month,
  currentMonth,
  label = t('Mes de los Presupuestos'),
  hrefOf = budgetsOf,
}: {
  month: string
  currentMonth: string
  label?: string
  hrefOf?: (month: string) => string
}) {
  return (
    <nav aria-label={label} className="mb-4 flex max-w-[44rem] flex-wrap items-center justify-center gap-2 lg:mb-5">
      <Link to={hrefOf(shiftMonth(month, -1))} aria-label={t('Mes anterior')} className={stepClassName}>
        <ChevronLeft size={20} aria-hidden="true" />
      </Link>
      <p className="min-w-[10.5rem] flex-1 text-center text-[1.05rem] font-semibold" aria-live="polite">
        {monthName(month)}
      </p>
      <Link to={hrefOf(shiftMonth(month, 1))} aria-label={t('Mes siguiente')} className={stepClassName}>
        <ChevronRight size={20} aria-hidden="true" />
      </Link>
      {month !== currentMonth && (
        <Link
          to={hrefOf(currentMonth)}
          className="inline-flex h-[44px] items-center rounded-full px-3 text-[0.95rem] font-medium text-ink-2 hover:bg-selected hover:text-ink"
        >
          {t('Mes actual')}
        </Link>
      )}
    </nav>
  )
}
