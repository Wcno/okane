import type { ReactNode } from 'react'
import { formatMoney } from '../../lib/money'
import { monthName } from '../../lib/months'
import type { NetWorthPeriod } from '../../netWorth/api'
import { Money } from '../Money'
import { t } from '../../i18n/t'

function Figure({ label, children, strong = false }: { label: string; children: ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-ink-3">{label}</dt>
      <dd className={`tabular-nums ${strong ? 'font-semibold' : 'text-ink-2'}`}>{children}</dd>
    </div>
  )
}

/**
 * The same series as the chart, newest month first. Each month is a block of label and
 * amount pairs, so a phone shows every figure without scrolling sideways.
 */
export function NetWorthTable({ periods }: { periods: NetWorthPeriod[] }) {
  return (
    <section
      aria-label={t('Evolución mensual del Patrimonio en tabla')}
      className="max-h-96 overflow-y-auto focus-visible:outline-2 focus-visible:outline-ink"
      tabIndex={0}
    >
      <ul className="divide-y divide-line">
        {[...periods].reverse().map((period) => (
          <li key={period.month} className="py-3 first:pt-0">
            <h4 className="font-medium">
              {monthName(period.month)}
              {period.estimated && <span className="ml-1.5 font-normal text-ink-3">{t('(estimado)')}</span>}
            </h4>
            <dl className="mt-1.5 space-y-1 text-[0.9rem]">
              <Figure label={t('Patrimonio')} strong><Money amount={period.netWorth} /></Figure>
              <Figure label={t('Saldos iniciales')}>{formatMoney(period.openingBalancesAdded, { sign: true })}</Figure>
              <Figure label={t('Ahorro neto')}><Money amount={period.netSavings} /></Figure>
              <Figure label={t('Rendimiento')}><Money amount={period.periodReturn} signed /></Figure>
            </dl>
          </li>
        ))}
      </ul>
    </section>
  )
}
