import { readJson } from '../../lib/http'
import { useLoaded } from '../../lib/useLoaded'
import { ExcelButton } from '../ExcelButton'
import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Dashboard } from '../../dashboard/api'
import { formatMoney } from '../../lib/money'
import type { NetWorthPeriod } from '../../netWorth/api'
import { useNetWorthHistory } from '../../netWorth/useNetWorthHistory'
import { smallSecondaryButtonClassName } from '../buttons'
import { Money } from '../Money'
import { BigFigure } from './BigFigure'
import { Card } from './Card'
import { NetWorthChart } from './NetWorthChart'
import { NetWorthTable } from './NetWorthTable'
import { t } from '../../i18n/t'

type View = 'chart' | 'table'

const VIEWS: { id: View; label: string }[] = [
  { id: 'chart', label: t('Gráfico') },
  { id: 'table', label: t('Tabla') },
]

/** These figures and links use the same cut, even when the separate history request fails. */
function MonthlySavings({ dashboard }: { dashboard: Dashboard }) {
  const [month, setMonth] = useState(dashboard.month)
  type Report = Pick<Dashboard, 'income' | 'expenses' | 'netSavings'> & { end: string }
  const { state, retry } = useLoaded(
    async () =>
      month === dashboard.month
        ? { ...dashboard, end: dashboard.today }
        : readJson<Report>('/api/dashboard?report_month=' + month, { failed: t('No se pudo consultar este mes.') }),
    { scope: month },
  )
  const report =
    month === dashboard.month
      ? { ...dashboard, end: dashboard.today }
      : state.status === 'ready'
        ? state.value
        : null
  return (
    <div className="mt-4">
      <label className="flex flex-wrap items-center justify-between gap-2 text-sm">
        {t('Mes del informe')}
        <input
          type="month"
          className="min-h-11 rounded-lg border border-line bg-surface px-2"
          value={month}
          max={dashboard.month}
          onChange={(event) => {
            const next = event.target.value
            if (next && next <= dashboard.month) setMonth(next)
          }}
        />
      </label>
      {report ? (
        <ReportRows month={month} dashboard={report} />
      ) : state.status === 'loading' ? (
        <p>{t('Cargando…')}</p>
      ) : (
        <button onClick={retry}>{t('Reintentar')}</button>
      )}
    </div>
  )
}

function ReportRows({
  month,
  dashboard,
}: {
  month: string
  dashboard: Pick<Dashboard, 'income' | 'expenses' | 'netSavings'> & { end: string }
}) {
  const range = 'from=' + month + '-01&to=' + dashboard.end
  const rows = [
    { path: '/incomes', label: t('Ingresos del mes'), amount: dashboard.income },
    { path: '/expenses', label: t('Gastos del mes'), amount: `-${dashboard.expenses}` },
  ]
  return (
    <dl className="mt-4 border-t border-line pt-2 text-[0.95rem]">
      {rows.map(({ path, label, amount }) => (
        <div key={path} className="flex flex-wrap items-center justify-between gap-x-3">
          <dt>
            <Link
              to={`${path}?${range}`}
              className="inline-flex min-h-11 items-center gap-1 rounded-md text-ink-2 hover:text-ink hover:underline lg:min-h-9"
            >
              {label}
              <ChevronRight size={15} aria-hidden="true" />
            </Link>
          </dt>
          <dd className="wrap-anywhere font-semibold tabular-nums">
            <Money amount={amount} signed />
          </dd>
        </div>
      ))}
      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 border-t border-line pt-3 font-semibold">
        <dt>{t('Ahorro neto')}</dt>
        <dd className="wrap-anywhere tabular-nums">
          <Money amount={dashboard.netSavings} />
        </dd>
      </div>
    </dl>
  )
}

/** Investment return and opening balances explain the rest of the change in net worth. */
function Breakdown({ period }: { period: NetWorthPeriod }) {
  const added = Number(period.openingBalancesAdded) !== 0
  return (
    <>
      <dl className="mt-2 space-y-2 text-[0.95rem]">
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-ink-2">{t('Rendimiento del período')}</dt>
          <dd className="font-semibold tabular-nums">
            <Money amount={period.periodReturn} signed />
          </dd>
        </div>
        {added && (
          <div className="flex items-baseline justify-between gap-4 border-t border-line pt-2">
            <dt className="text-ink-2">{t('Saldos iniciales incorporados')}</dt>
            <dd className="font-semibold tabular-nums">
              {formatMoney(period.openingBalancesAdded, { sign: true })}
            </dd>
          </div>
        )}
      </dl>
      {added && (
        <p className="mt-2 text-[0.85rem] text-ink-3">
          {t('Es dinero que ya tenías en Cuentas que empezaron este mes; no es ahorro ni ganancia.')}
        </p>
      )}
    </>
  )
}

/** Patrimonio today, how this month's change splits, and its monthly evolution as a chart or a table. */
export function NetWorthCard({ dashboard }: { dashboard: Dashboard }) {
  const { state, retry } = useNetWorthHistory()
  const [view, setView] = useState<View>('chart')
  const periods = state.status === 'ready' ? state.value : []
  const current = periods[periods.length - 1]

  return (
    <Card id="net-worth" title={t('Patrimonio')} link={{ to: '/accounts', text: t('Cuentas') }}>
      <BigFigure amount={dashboard.netWorth} secondary />
      {dashboard.investments ? (
        <dl className="mt-3 text-[0.95rem]">
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <dt>
              <Link
                to="/investments/dashboard"
                className="inline-flex min-h-11 items-center gap-1 rounded-md text-ink-2 hover:text-ink hover:underline lg:min-h-9"
              >
                {t('Valor en posiciones')}
                <ChevronRight size={15} aria-hidden="true" />
              </Link>
            </dt>
            <dd className="wrap-anywhere font-semibold tabular-nums">
              {formatMoney(dashboard.investments.positionsValue)}
            </dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <dt className="text-ink-2">{t('Efectivo del bróker')}</dt>
            <dd className="wrap-anywhere font-semibold tabular-nums">
              <Money amount={dashboard.investments.cash} />
            </dd>
          </div>
        </dl>
      ) : (
        <p className="mt-3 text-ink-2">{t('Incluye el saldo de tus Cuentas archivadas.')}</p>
      )}
      {dashboard.investments?.estimated && (
        <p className="mt-2 text-[0.87rem] text-ink-3">
          {t('Algunas inversiones se estiman con tu última operación.')}{' '}
          <Link className="font-semibold text-primary underline underline-offset-2" to="/investments/dashboard">
            {t('Revisar precios')}
          </Link>
        </p>
      )}
      <MonthlySavings dashboard={dashboard} />

      {state.status === 'loading' && (
        <p role="status" className="mt-5 text-ink-3">
          {t('Cargando la evolución…')}
        </p>
      )}
      {(state.status === 'failed' || state.status === 'gone') && (
        <div className="mt-5">
          <p className="text-ink-2">{state.message}</p>
          <button type="button" onClick={retry} className={`${smallSecondaryButtonClassName} mt-3`}>
            {t('Reintentar')}
          </button>
        </div>
      )}
      {current && (
        <>
          <Breakdown period={current} />
          <div className="mt-5 border-t border-line pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[0.95rem] font-medium text-ink-2">{t('Evolución mensual')}</h3>
              <ExcelButton
                filename={'patrimonio-' + current.closingCut}
                sheets={() => [
                  {
                    name: t('Patrimonio'),
                    headers: [
                      t('Mes'),
                      t('Cierre'),
                      t('Patrimonio inicial (USD)'),
                      t('Saldos iniciales añadidos (USD)'),
                      t('Ahorro neto (USD)'),
                      t('Rendimiento (USD)'),
                      t('Patrimonio final (USD)'),
                      t('Precios estimados'),
                    ],
                    rows: periods.map((p) => [
                      p.month,
                      p.closingCut,
                      Number(p.openingNetWorth),
                      Number(p.openingBalancesAdded),
                      Number(p.netSavings),
                      Number(p.periodReturn),
                      Number(p.netWorth),
                      p.estimated ? t('Sí') : t('No'),
                    ]),
                  },
                ]}
              />
              <div
                className="inline-flex rounded-full bg-surface-2 p-1"
                role="group"
                aria-label={t('Vista de la evolución')}
              >
                {VIEWS.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={view === id}
                    onClick={() => setView(id)}
                    className="min-h-10 rounded-full px-3.5 text-[0.9rem] font-semibold text-ink-2 transition-colors hover:text-primary aria-pressed:bg-primary aria-pressed:text-on-primary lg:min-h-8"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-3">
              {view === 'chart' ? <NetWorthChart periods={periods} /> : <NetWorthTable periods={periods} />}
            </div>
          </div>
        </>
      )}
    </Card>
  )
}
