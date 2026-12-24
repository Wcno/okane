import { toCents } from '../../lib/decimal'
import type { Dashboard } from '../../dashboard/api'
import { percentOf, perDaySentence } from '../../dashboard/presentation'
import { formatMoney } from '../../lib/money'
import bay from '../../panama-bay.webp'
import { Money } from '../Money'
import { BigFigure } from './BigFigure'
import { t } from '../../i18n/t'

/** The first product answer: available spending through month end, with its breakdown. */
export function AvailableCard({ dashboard }: { dashboard: Dashboard }) {
  const { available, spendingBalance, committed, committedCount } = dashboard
  const availablePart = toCents(available) > 0n ? available : '0.00'

  return (
    <section aria-labelledby="available-title" className="overflow-hidden rounded-card border border-primary/15 bg-surface shadow-card">
      <div className="bay relative p-5 lg:p-6">
        <img
          src={bay}
          alt=""
          className="absolute inset-y-0 right-0 -z-10 h-full w-1/2 object-cover object-[right_88%] mask-l-from-0% mask-l-to-75%"
        />
        <h2 id="available-title" className="text-[1.08rem] font-semibold tracking-[-0.01em]">
          {t('Disponible hasta fin de mes')}
        </h2>
        <BigFigure amount={available} />
        <p className="mt-3 w-3/5 max-w-[32ch] text-ink-2">{perDaySentence(dashboard)}</p>
      </div>

      <div className="p-5 lg:p-6">
        <div className="flex items-baseline justify-between gap-4 text-[0.95rem]">
          <span className="text-ink-2">{t('Saldo en Cuentas de gastos')}</span>
          <Money amount={spendingBalance} className="font-semibold tabular-nums" />
        </div>

        <div
          className="mt-3 flex h-2.5 gap-0.5"
          role="img"
          aria-label={t('Del Saldo en Cuentas de gastos, {available} están disponibles y {committed} comprometidos.', { available: formatMoney(available), committed: formatMoney(committed) })}
        >
          <span
            className="rounded-full bg-primary transition-[flex-grow] duration-500 ease-out-quart"
            style={{ flexGrow: percentOf(availablePart, spendingBalance), flexBasis: 0 }}
          />
          <span
            className="rounded-full bg-reserved"
            style={{ flexGrow: percentOf(committed, spendingBalance), flexBasis: 0 }}
          />
        </div>

        <dl className="mt-3.5 flex flex-wrap gap-x-8 gap-y-2 text-[0.95rem]">
          <div className="flex items-baseline gap-2">
            <span className="size-2.5 translate-y-px rounded-full bg-primary" aria-hidden="true" />
            <dt className="text-ink-2">{t('Disponible')}</dt>
            <dd className="font-semibold tabular-nums"><Money amount={available} /></dd>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="size-2.5 translate-y-px rounded-full bg-reserved" aria-hidden="true" />
            <dt className="text-ink-2">
              {committedCount === 1 ? t('Comprometido en 1 pago') : t('Comprometido en {committedCount} pagos', { committedCount })}
            </dt>
            <dd className="font-semibold tabular-nums">{formatMoney(committed)}</dd>
          </div>
        </dl>
      </div>
    </section>
  )
}
