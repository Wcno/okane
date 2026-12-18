import { ChartLine, Coins, ChevronRight } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { ExcelButton } from '../components/ExcelButton'
import { PortfolioHistory } from '../components/investments/PortfolioHistory'
import { chartRange, loadSeries, ranges } from '../investments/history'
import { listPositions } from '../investments/api'
import { isCrypto } from '../investments/crypto'
import { portfolioSheets } from '../investments/reports'
import { sumAmounts } from '../lib/decimal'
import { BigFigure } from '../components/dashboard/BigFigure'
import { Card } from '../components/dashboard/Card'
import { DistributionCard } from '../components/investments/DistributionCard'
import { Figure, ReturnLine } from '../components/investments/Figures'
import { Money } from '../components/Money'
import { EmptyState, Pending, ScreenHeader } from '../components/screen/Screen'
import { getDashboard, type InvestmentsDashboard as Dashboard } from '../investments/portfolio'
import { performancePath } from '../investments/presentation'
import { formatMoney } from '../lib/money'
import { useLoaded } from '../lib/useLoaded'

const intro = 'Todas tus cuentas de inversión, en USD.'

function AccountRows({ dashboard }: { dashboard: Dashboard }) {
  return (
    <ul className="mt-2 divide-y divide-line">
      {dashboard.accounts.map((account) => (
        <li key={account.id} className="flex items-start gap-3 py-3">
          <div className="min-w-0 flex-1">
            <p className="break-words font-medium">
              {account.name}
              {account.archived && <span className="font-normal text-ink-3"> · Archivada</span>}
            </p>
            <p className="text-[0.87rem] leading-snug text-ink-3">
              Aporte neto {formatMoney(account.netContribution)}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-semibold tabular-nums">
              <Money amount={account.value} />
            </p>
            <ReturnLine value={account.return} />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** The portfolio at a glance: what it is worth, what the User put in, what it earned and how it splits. */
export function InvestmentsDashboard() {
  const [params, setParams] = useSearchParams()
  const requested = Object.keys(ranges).find((key) => key === params.get('period')) ?? '1M'
  const { state, retry } = useLoaded(
    async () => {
      const [dashboard, positions] = await Promise.all([getDashboard(), listPositions()])
      const range = chartRange(
        requested,
        positions.some((p) => p.marketClose !== null),
      )
      const series = await loadSeries('all', range)
      return { dashboard, positions, series, range }
    },
    { scope: requested },
  )

  if (state.status !== 'ready') {
    return (
      <>
        <ScreenHeader title="Inversiones" intro={intro} />
        <Pending state={state} retry={retry} loading="Cargando tus inversiones…" />
      </>
    )
  }

  const { dashboard, positions, series, range } = state.value
  if (dashboard.accounts.length === 0) {
    return (
      <>
        <ScreenHeader title="Inversiones" intro={intro} />
        <EmptyState
          icon={ChartLine}
          title="Aún no tienes una Cuenta de inversión"
          text="Crea la Cuenta de tu bróker, fondéala con una Transferencia y registra tus compras. Aquí verás su valor, tu Aporte neto y su Rendimiento."
          action={{ to: '/accounts/create', label: 'Crear cuenta' }}
        />
      </>
    )
  }

  return (
    <>
      <ScreenHeader
        title="Inversiones"
        intro={intro}
        action={{ to: '/investments/transactions/buy', label: 'Registrar compra' }}
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        {[
          { label: 'Bolsa de valores', crypto: false, path: '/investments/securities', icon: ChartLine },
          { label: 'Criptomonedas', crypto: true, path: '/investments/crypto', icon: Coins },
        ].map(({ label, crypto, path, icon: Icon }) => {
          const holdings = positions.filter((p) => isCrypto(p.asset) === crypto)
          return (
            <Link
              key={path}
              to={path}
              className="flex min-w-0 items-center gap-3 rounded-card border border-line bg-surface p-4 shadow-card hover:border-primary"
            >
              <Icon
                size={22}
                className={crypto ? 'text-crypto-icon' : 'text-investment-icon'}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{label}</span>
                <span className="text-sm text-ink-3">
                  {holdings.length} {holdings.length === 1 ? 'posición' : 'posiciones'}
                </span>
              </span>
              <strong className="max-w-[48%] wrap-anywhere text-right tabular-nums">
                {formatMoney(sumAmounts(holdings.map((p) => p.value)))}
              </strong>
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
          )
        })}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-5">
        <div className="min-w-0 space-y-4 lg:col-span-7 lg:space-y-5">
          <Card
            summary
            id="portfolio-value"
            title="Valor del portafolio"
            link={{ to: performancePath, text: 'Rendimiento' }}
          >
            <BigFigure amount={dashboard.value} />
            <div className="mt-3.5">
              <ReturnLine value={dashboard.return} suffix="de Rendimiento sobre tu Aporte neto" />
            </div>
            {dashboard.estimated && (
              <p className="mt-2 max-w-[52ch] text-[0.87rem] text-ink-3">
                Algunos precios son estimados a partir de tu última operación. Revisa las fechas y los precios en
                cada cartera.
              </p>
            )}
            <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              <Figure label="Aporte neto" hint="Lo que has puesto, menos lo que has retirado">
                {formatMoney(dashboard.netContribution)}
              </Figure>
              <Figure label="Efectivo" hint="Sin invertir en las Cuentas">
                <Money amount={dashboard.cash} />
              </Figure>
              <Figure label="Posiciones" hint="Valor de lo que tienes comprado">
                {formatMoney(dashboard.positionsValue)}
              </Figure>
            </dl>
          </Card>
          <Card id="investment-history" title="Evolución del portafolio">
            <p className="mb-3 mt-1 text-sm text-ink-3">
              Incluye el efectivo de los brókeres y el valor de ambas carteras.
            </p>
            <PortfolioHistory
              hasCloses={positions.some((p) => p.marketClose !== null)}
              global
              series={series}
              range={range}
              onSelect={(value) => setParams({ period: value })}
            />
          </Card>
          <Card id="investment-accounts" title="Cuentas de inversión" link={{ to: '/accounts', text: 'Cuentas' }}>
            <AccountRows dashboard={dashboard} />
          </Card>
        </div>
        <div className="min-w-0 lg:col-span-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Link
              className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline"
              to="/investments/transactions"
            >
              Ver transacciones
            </Link>
            <ExcelButton
              filename={'inversiones-' + dashboard.asOf + '-' + range}
              sheets={() => portfolioSheets(positions, series, dashboard)}
            />
          </div>
          <DistributionCard dashboard={dashboard} />
        </div>
      </div>
    </>
  )
}
