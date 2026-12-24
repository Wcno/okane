import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PositionPrice } from '../components/investments/PositionPrice'
import { ChartLine, TrendingDown } from 'lucide-react'
import { Card } from '../components/dashboard/Card'
import { BigFigure } from '../components/dashboard/BigFigure'
import { Figure, ReturnLine } from '../components/investments/Figures'
import { EmptyState, Pending, ScreenHeader, NoticeBanner, cardClassName } from '../components/screen/Screen'
import { smallSecondaryButtonClassName } from '../components/buttons'
import { listPositions, type Position } from '../investments/api'
import {
  describeAsset,
  performancePath,
  unitsPhrase,
  formatPrice,
  formatUnits,
  formatPercent,
} from '../investments/presentation'
import { positionTotals, percentOf, returnOnCost } from '../investments/valuation'
import { sellPresetOf } from '../investments/tradePreset'
import { formatMoney, moneyColor } from '../lib/money'
import { formatDay } from '../lib/dates'
import { toCents, sumAmounts } from '../lib/decimal'
import { useScreenNotice } from '../lib/notice'
import { useLoaded } from '../lib/useLoaded'
import { choice, names, ranges, chartRange, loadSeries, type Kind, type Mark } from '../investments/history'
import { PortfolioHistory } from '../components/investments/PortfolioHistory'
import { ExcelButton } from '../components/ExcelButton'
import { portfolioSheets, transactionSheet } from '../investments/reports'
import { language, t } from '../i18n/t'

const tabs = {
  activos: t('Activos'),
  estadisticas: t('Estadísticas'),
  transacciones: t('Transacciones'),
  eventos: t('Eventos'),
}
const link =
  'inline-flex items-center min-h-11 text-sm font-semibold text-primary underline-offset-4 hover:underline'
function Change({ amount, percent }: { amount?: string | null; percent?: string | null }) {
  if (amount == null) return <span aria-label={t('Cambio no disponible')}>—</span>
  return (
    <span className={'tabular-nums font-semibold ' + moneyColor(amount)}>
      {Number(amount) > 0 ? '↗ ' : Number(amount) < 0 ? '↘ ' : ''}
      {formatMoney(amount, { sign: true })} {percent != null && '(' + formatPercent(percent) + ')'}
    </span>
  )
}

function TransactionsTab({ marks, lots = false }: { marks: Mark[]; lots?: boolean }) {
  const [asset, setAsset] = useState('')
  const [type, setType] = useState('')
  const visible = marks
    .filter((m) => (!asset || asset === String(m.asset_id)) && (!type || type === m.type))
    .reverse()
  return (
    <div>
      {!lots && (
        <div className="mb-4 flex flex-wrap gap-2">
          <select
            className="min-h-11 rounded-lg bg-surface-2 px-3"
            aria-label={t('Activo')}
            value={asset}
            onChange={(e) => setAsset(e.target.value)}
          >
            <option value="">{t('Todos los Activos')}</option>
            {[...new Map(marks.map((m) => [m.asset_id, m.symbol]))].map(([id, symbol]) => (
              <option key={id} value={id}>
                {symbol}
              </option>
            ))}
          </select>
          <select
            className="min-h-11 rounded-lg bg-surface-2 px-3"
            aria-label={t('Operación')}
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="">{t('Todas las operaciones')}</option>
            {Object.entries(names).map(([id, n]) => (
              <option key={id} value={id}>
                {n}
              </option>
            ))}
          </select>
          {!!visible.length && <ExcelButton filename={t('transacciones')} sheets={() => [transactionSheet(visible)]} />}
        </div>
      )}
      {!visible.length && <p>{t('No hay operaciones en esta selección.')}</p>}
      {visible.map((m) => (
        <div
          key={m.id}
          className="flex flex-wrap items-center justify-between gap-x-3 border-t border-line py-2 text-sm"
        >
          <div>
            <b>
              {m.symbol} · {names[m.type]}
            </b>{' '}
            · {formatDay(m.date)}
            {m.gain != null && (
              <p>
                {t('Variación desde la compra')} · <Change amount={m.gain} />
              </p>
            )}
            <p className="text-ink-2">
              {m.units && m.unit_price && formatUnits(m.units) + ' × ' + formatPrice(m.unit_price) + ' · '}
              {formatMoney(m.cash_amount)} · {t('Comisión')} {formatMoney(m.commission)}
            </p>
          </div>
          <div className="flex gap-4">
            <Link className={link} to={'/investments/transactions/' + m.id + '/edit'}>
              {t('Editar')}
            </Link>
            <Link className={link} to={'/investments/transactions/' + m.id + '/delete'}>
              {t('Eliminar')}
            </Link>
          </div>
        </div>
      ))}
    </div>
  )
}

function Statistics({ positions }: { positions: Position[] }) {
  const total = positionTotals(positions).value
  if (!Number(total)) return <p>{t('Sin valor para calcular la distribución.')}</p>
  const running = [0n]
  for (const item of positions) running.push(running.at(-1)! + toCents(item.value))
  const weights = positions.map((p, index) => {
    const prior = running[index]
    const weight = (
      Number(percentOf(prior + toCents(p.value), toCents(total))) - Number(percentOf(prior, toCents(total)))
    ).toFixed(2)
    return { p, weight }
  })
  return (
    <div className="grid gap-7 lg:grid-cols-2">
      <div>
        <h2 className="font-semibold">{t('Riesgo de concentración')}</h2>
        {weights.map(({ p, weight }) => (
          <div key={p.asset.id} className="mt-4">
            <div className="flex justify-between text-sm">
              <b>{p.asset.symbol}</b>
              {weight} %
            </div>
            <div className="mt-1 h-2 rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-primary" style={{ width: weight + '%' }} />
            </div>
          </div>
        ))}
      </div>
      <div>
        <h2 className="mb-4 font-semibold">{t('Mapa de activos')}</h2>
        <div className="flex min-h-48 overflow-hidden rounded-xl">
          {weights.map(({ p, weight }) => (
            <div
              key={p.asset.id}
              style={{ width: weight + '%' }}
              title={p.asset.symbol + ' ' + weight + ' %'}
              className={
                'flex flex-col items-center justify-center overflow-hidden border border-surface text-sm font-semibold ' +
                (Number(p.dayChange) > 0
                  ? 'bg-good/15 text-good'
                  : Number(p.dayChange) < 0
                    ? 'bg-critical/15 text-critical'
                    : 'bg-surface-2')
              }
            >
              <span>{p.asset.symbol}</span>
              <span>{formatPercent(p.dayChangePercent ?? null)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function PositionsSummary({ positions }: { positions: Position[] }) {
  const totals = positionTotals(positions)
  const allAtClose = positions.every(({ price }) => price.source === 'provider')
  return (
    <Card
      summary
      id="positions-value"
      title={t('Valor de las posiciones')}
      link={{ to: performancePath, text: t('Rendimiento') }}
    >
      <BigFigure amount={totals.value} />
      <div className="mt-3.5">
        <ReturnLine value={totals.return} suffix={t('sobre el costo')} />
      </div>
      <p className="mt-2 text-[0.87rem] text-ink-3">
        {allAtClose
          ? t('A precios de cierre, sin el efectivo del bróker.')
          : t('Con tus precios de referencia, sin el efectivo del bróker.')}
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
      {positions.length > 0 && positions.every(({ asset }) => asset.provider === 'sample') && (
        <p className="mt-1 text-[0.87rem] text-ink-3">
          {t('Estos activos de ejemplo no reciben cierres automáticos. Si el precio es estimado, usamos tu última operación. Puedes actualizarlo en «Corregir precio».')}
        </p>
      )}
    </Card>
  )
}

function Row({
  position,
  onChange,
  justBought,
  marks,
}: {
  marks: Mark[]
  position: Position
  onChange: () => void
  justBought: boolean
}) {
  const { asset, accounts } = position
  const [expanded, setExpanded] = useState(justBought)
  const share = position.portfolioPercent === null ? t('No aplica') : `${position.portfolioPercent} %`
  const holding = t('{units} · costo promedio {price}', { units: unitsPhrase(position.units), price: formatPrice(position.averageCost) })

  return (
    <li className="py-3.5">
      <button
        type="button"
        className="flex w-full flex-wrap items-center justify-between gap-2 py-2 text-left text-sm md:hidden"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <b>
          <span className="sr-only">{t('Detalles de')} </span>
          {asset.symbol} <span aria-hidden="true">{expanded ? '▴' : '▾'}</span>
        </b>
        <span className="text-right">
          <strong>{formatMoney(position.value)}</strong>
          <br />
          <Change {...returnOnCost(position.value, position.cost)} />
        </span>
      </button>
      <div className={expanded ? 'block' : 'hidden md:block'}>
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
              {asset.assetType !== 'Digital Currency' && (
                <Link
                  to="/investments/transactions/dividend?kind=securities"
                  state={sellPresetOf(position)}
                  aria-label={t('Registrar dividendo de {symbol}', { symbol: asset.symbol })}
                  className={smallSecondaryButtonClassName}
                >
                  {t('Registrar dividendo')}
                </Link>
              )}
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
        <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm">
          <span>
            {t('Cambio diario')} · <Change amount={position.dayChange} percent={position.dayChangePercent} />
          </span>
          <span>
            {t('Ganancia')} · <Change {...returnOnCost(position.value, position.cost)} />
          </span>
        </div>
        <details className="mt-2">
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">
            {t('Lotes de compra')} · {asset.symbol}
          </summary>
          <p className="mb-2 text-xs text-ink-3">
            {t('Cada compra se compara con el precio actual sobre sus unidades originales, incluso si vendiste después.')}
          </p>
          <TransactionsTab lots marks={marks.filter((m) => m.asset_id === asset.id)} />
        </details>
      </div>
    </li>
  )
}

function PortfolioPage({ kind }: { kind: Kind }) {
  const [params, setParams] = useSearchParams()
  const [revision, setRevision] = useState(0)
  const confirmation = useScreenNotice()
  const crypto = kind === 'crypto'
  const requested = Object.keys(ranges).find((k) => k === params.get('range')) ?? '1M'
  const tab = Object.keys(tabs).find((k) => k === params.get('tab') && !(crypto && k === 'eventos')) ?? 'activos'
  function choose(key: string, value: string) {
    const next = new URLSearchParams(params)
    next.set(key, value)
    setParams(next)
  }
  const availableTabs = Object.entries(tabs).filter(([k]) => !crypto || k !== 'eventos')
  const buy = '/investments/transactions/buy?kind=' + kind
  const { state, retry } = useLoaded(
    async () => {
      const loadedAt = new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'es-PA', {
        timeZone: 'America/Panama',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date())
      const [positions, all] = await Promise.all([listPositions(kind), crypto ? listPositions() : []])
      const range = chartRange(
        requested,
        positions.some((p) => p.marketClose !== null),
      )
      const series = await loadSeries(kind, range)
      return { positions, series, all, loadedAt, range }
    },
    { scope: kind + requested, reloadOn: revision },
  )
  const positions = state.status === 'ready' ? state.value.positions : []
  const range = state.status === 'ready' ? state.value.range : '1M'
  const totals = positionTotals(positions)
  const delta =
    positions.length && positions.every((p) => p.dayChange != null)
      ? sumAmounts(positions.map((p) => p.dayChange!))
      : null
  const percent =
    delta && totals.marketValue ? percentOf(toCents(delta), toCents(totals.marketValue) - toCents(delta)) : null
  return (
    <>
      <ScreenHeader
        title={crypto ? t('Criptomonedas') : t('Bolsa de valores')}
        intro={crypto ? t('Monedas digitales en USD') : t('Acciones y fondos en USD')}
        action={{ to: buy, label: t('Registrar compra') }}
      />
      <NoticeBanner notice={confirmation?.notice ?? null} />
      <nav className="mb-4 flex flex-wrap gap-x-5" aria-label={t('Herramientas de inversión')}>
        <Link className={link} to="/investments/dashboard">
          {t('Inversiones')}
        </Link>
        <Link className={link} to={performancePath}>
          {t('Rendimiento')}
        </Link>
        <Link className={link} to="/investments/transactions">
          {t('Ver transacciones')}
        </Link>
        <Link className={link} to={crypto ? '/investments/securities' : '/investments/crypto'}>
          {crypto ? t('Bolsa de valores') : t('Criptomonedas')}
        </Link>
        {state.status === 'ready' && tab !== 'transacciones' && tab !== 'eventos' && (
          <ExcelButton
            filename={(crypto ? 'cripto' : 'bolsa') + '-' + range}
            sheets={() => portfolioSheets(positions, state.value.series)}
          />
        )}
      </nav>
      {state.status !== 'ready' ? (
        <Pending state={state} retry={retry} loading={t('Cargando tus Posiciones…')} />
      ) : (
        <>
          <section className={cardClassName}>
            <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(15rem,1fr)_2fr]">
              <div className="min-w-0">
                <PositionsSummary positions={positions} />
                <p className="mt-2 text-xs text-ink-3">{t('Consulta en USD · {time} (Panamá)', { time: state.value.loadedAt })}</p>
                <p className="mt-4 text-sm">
                  {t('Cambio diario')} · <Change amount={delta} percent={percent} />
                </p>
                <p className="text-xs text-ink-3">
                  {delta == null
                    ? t('Se necesitan dos cierres por Activo.')
                    : t('Entre los últimos dos cierres, con las unidades actuales.')}
                </p>
                {crypto && (
                  <p className="mt-3 text-sm">
                    {formatPercent(
                      percentOf(toCents(totals.value), toCents(positionTotals(state.value.all).value)),
                    ).replace(/^\+/, '')}{' '}
                    {t('del total de posiciones')}
                  </p>
                )}
              </div>
              <div className="min-w-0">
                <PortfolioHistory
                  hasCloses={positions.some((p) => p.marketClose !== null)}
                  range={range}
                  series={state.value.series}
                  onSelect={(value) => choose('range', value)}
                />
              </div>
            </div>
          </section>
          <div role="tablist" aria-label={t('Vistas de la cartera')} className="my-4 flex flex-wrap gap-1">
            {availableTabs.map(([k, v], index) => (
              <button
                key={k}
                role="tab"
                id={'tab-' + k}
                aria-selected={tab === k}
                aria-controls={'panel-' + k}
                tabIndex={tab === k ? 0 : -1}
                className={choice}
                onClick={() => choose('tab', k)}
                onKeyDown={(event) => {
                  const count = availableTabs.length
                  const next = new Map([
                    ['ArrowRight', (index + 1) % count],
                    ['ArrowLeft', (index + count - 1) % count],
                    ['Home', 0],
                    ['End', count - 1],
                  ]).get(event.key)
                  if (next === undefined) return
                  event.preventDefault()
                  const key = availableTabs[next][0]
                  document.getElementById('tab-' + key)?.focus()
                  choose('tab', key)
                }}
              >
                {v}
              </button>
            ))}
          </div>
          {availableTabs
            .filter(([k]) => k !== tab)
            .map(([k]) => (
              <div key={k} role="tabpanel" id={'panel-' + k} aria-labelledby={'tab-' + k} hidden />
            ))}
          <div
            role="tabpanel"
            tabIndex={0}
            id={'panel-' + tab}
            aria-labelledby={'tab-' + tab}
            className={cardClassName}
          >
            <section aria-label={tab === 'activos' ? t('Posiciones') : undefined}>
              {tab === 'activos' &&
                (positions.length ? (
                  <ul className="divide-y divide-line">
                    {positions.map((position) => (
                      <Row
                        key={position.asset.id}
                        position={position}
                        justBought={confirmation?.refreshAssetId === position.asset.id}
                        onChange={() => setRevision((n) => n + 1)}
                        marks={state.value.series.purchases}
                      />
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    icon={ChartLine}
                    title={t('Aún no tienes Posiciones')}
                    text={t('Registra una compra en tu Cuenta de inversión para ver aquí su valor.')}
                    action={{ to: buy, label: t('Registrar tu primera compra') }}
                  />
                ))}
              {tab === 'activos' && positions.length > 0 && (
                <Link className={link} to={buy}>
                  {t('Registrar otra compra')}
                </Link>
              )}
              {tab === 'estadisticas' && <Statistics positions={positions} />}
              {tab === 'transacciones' && (
                <>
                  <p className="mb-4 text-sm text-ink-2">
                    {t('Todo el historial de la cartera, independiente del rango del gráfico.')}
                  </p>
                  <TransactionsTab marks={state.value.series.history} />
                </>
              )}
              {tab === 'eventos' && (
                <>
                  <h2 className="mb-3 font-semibold">{t('Dividendos registrados')}</h2>
                  <p className="mb-2 text-sm text-ink-2">
                    {t('Historial completo de cobros. Los dividendos no se importan automáticamente. Usa el importe neto de tu extracto.')}
                  </p>
                  <Link className={link} to="/investments/transactions/dividend?kind=securities">
                    {t('Registrar dividendo')}
                  </Link>
                  {state.value.series.history.some((m) => m.type === 'dividend') && (
                    <ExcelButton
                      filename={t('dividendos')}
                      sheets={() => [
                        transactionSheet(state.value.series.history.filter((m) => m.type === 'dividend')),
                      ]}
                    />
                  )}
                  <TransactionsTab lots marks={state.value.series.history.filter((m) => m.type === 'dividend')} />
                </>
              )}
            </section>
          </div>
        </>
      )}
    </>
  )
}

export function Securities() {
  return <PortfolioPage kind="securities" />
}
export function Crypto() {
  return <PortfolioPage kind="crypto" />
}
