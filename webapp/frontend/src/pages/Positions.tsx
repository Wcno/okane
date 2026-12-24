import { ChartLine, History, TrendingDown } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { smallSecondaryButtonClassName } from '../components/buttons'
import { BigFigure } from '../components/dashboard/BigFigure'
import { Card } from '../components/dashboard/Card'
import { Figure, ReturnLine } from '../components/investments/Figures'
import { PositionPrice } from '../components/investments/PositionPrice'
import { EmptyState, NoticeBanner, Pending, ScreenHeader, cardClassName } from '../components/screen/Screen'
import { listPositions, type Position } from '../investments/api'
import { describeAsset, formatPrice, formatUnits, performancePath, unitsPhrase } from '../investments/presentation'
import { sellPresetOf } from '../investments/tradePreset'
import { positionTotals } from '../investments/valuation'
import { formatMoney } from '../lib/money'
import { useScreenNotice } from '../lib/notice'
import { useLoaded } from '../lib/useLoaded'
import { t } from '../i18n/t'

function PositionsSummary({ positions }: { positions: Position[] }) {
  const totals = positionTotals(positions)
  const allAtClose = positions.every(({ price }) => price.source === 'provider')
  return (
    <Card summary id="positions-value" title={t('Valor de las posiciones')} link={{ to: performancePath, text: t('Rendimiento') }}>
      <BigFigure amount={totals.value} />
      <div className="mt-3.5">
        <ReturnLine value={totals.return} suffix={t('sobre el costo')} />
      </div>
      <p className="mt-2 text-[0.87rem] text-ink-3">
        {allAtClose ? t('A precios de cierre, sin el efectivo del bróker.') : t('Con tus precios de referencia, sin el efectivo del bróker.')}
      </p>
      <dl className="mt-5 grid grid-cols-1 gap-3">
        <Figure label={t('Costo de compra')}>{formatMoney(totals.cost)}</Figure>
        {totals.marketValue !== null && !allAtClose && (
          <Figure label={t('Valor a precios de cierre')}>{formatMoney(totals.marketValue)}</Figure>
        )}
      </dl>
      <p className="mt-4 text-[0.9rem] font-semibold text-ink-2">
        {totals.marketCount
          ? t('Con cierre de mercado · {marketCount} de {length}', { marketCount: totals.marketCount, length: positions.length })
          : t('Sin cotizaciones de mercado')}
      </p>
      {positions.every(({ asset }) => asset.provider === 'sample') && (
        <p className="mt-1 text-[0.87rem] text-ink-3">
          {t('El catálogo de ejemplo permite fijar precios en USD. Los precios estimados corresponden a tu última operación.')}
        </p>
      )}
    </Card>
  )
}

function Row({ position, onChange, justBought }: { position: Position; onChange: () => void; justBought: boolean }) {
  const { asset, accounts } = position
  const share = position.portfolioPercent === null ? t('No aplica') : `${position.portfolioPercent} %`
  const holding = t('{units} · costo promedio {price}', { units: unitsPhrase(position.units), price: formatPrice(position.averageCost) })

  return (
    <li className="py-3.5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-[1.05rem] font-semibold">{describeAsset(asset)}</h3>
          <p className="mt-0.5 break-words text-[0.87rem] leading-snug text-ink-3">{holding}</p>
          <PositionPrice position={position} onChange={onChange} justBought={justBought} />
          {accounts.length > 1 && (
            <p className="mt-0.5 break-words text-[0.87rem] leading-snug text-ink-3">
              {t('En {count} Cuentas:', { count: accounts.length })}{' '}
              {accounts.map((item) => `${item.accountName} ${formatUnits(item.units)}`).join(' · ')}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link
              to="/investments/transactions/sell"
              state={sellPresetOf(position)}
              aria-label={t('Vender {symbol}', { symbol: asset.symbol })}
              className={smallSecondaryButtonClassName}
            >
              <TrendingDown size={17} aria-hidden="true" />
              {t('Vender')}
            </Link>
            <Link
              to={`/investments/assets/${asset.id}/price`}
              className="inline-flex min-h-[44px] items-center text-[0.87rem] font-semibold text-primary underline underline-offset-2 hover:text-ink"
            >
              {t('Corregir precio de {symbol}', { symbol: asset.symbol })}
            </Link>
          </div>
        </div>
        <div className="max-w-[44%] wrap-anywhere text-right">
          <p className="text-[1rem] font-semibold tabular-nums">{formatMoney(position.value)}</p>
          <p className="mt-0.5 text-[0.87rem] font-semibold text-series">
            <span className="sr-only">{t('Porcentaje del portafolio:')} </span>
            {share}
          </p>
        </div>
      </div>
    </li>
  )
}

/** What the User holds of each Asset, grouped across Accounts, with its cost, value and share of the portfolio. */
export function Positions() {
  const [revision, setRevision] = useState(0)
  const { state, retry } = useLoaded(listPositions, { reloadOn: revision })
  const confirmation = useScreenNotice()
  const notice = confirmation?.notice ?? null
  const hasPositions = state.status === 'ready' && state.value.length > 0

  return (
    <>
      <ScreenHeader
        title={t('Posiciones')}
        intro={t('Valor en USD de tus Activos, costo promedio y fecha del precio de referencia.')}
        // With nothing held, the empty state already asks for the first purchase.
        action={hasPositions ? { to: '/investments/transactions/buy', label: t('Registrar compra') } : undefined}
      />

      <div className="mb-5 lg:mb-6">
        <Link to="/investments/transactions" className={smallSecondaryButtonClassName}>
          <History size={17} aria-hidden="true" />
          {t('Ver transacciones')}
        </Link>
      </div>

      <NoticeBanner notice={notice} className="max-w-[44rem]" />

      {state.status !== 'ready' ? (
        <Pending state={state} retry={retry} loading={t('Cargando tus Posiciones…')} />
      ) : state.value.length === 0 ? (
        <EmptyState
          icon={ChartLine}
          title={t('Aún no tienes Posiciones')}
          text={t('Registra la compra de un Activo en tu Cuenta de inversión y aparecerá aquí con su costo promedio y su valor.')}
          action={{ to: '/investments/transactions/buy', label: t('Registrar tu primera compra') }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-5">
          <div className="min-w-0 lg:col-span-5">
            <PositionsSummary positions={state.value} />
          </div>
          <section aria-label={t('Posiciones')} className={`${cardClassName} min-w-0 lg:col-span-7`}>
            <ul className="divide-y divide-line">
              {state.value.map((position) => (
                <Row
                  key={position.asset.id}
                  position={position}
                  justBought={confirmation?.refreshAssetId === position.asset.id}
                  onChange={() => setRevision((n) => n + 1)}
                />
              ))}
            </ul>
          </section>
        </div>
      )}
    </>
  )
}
