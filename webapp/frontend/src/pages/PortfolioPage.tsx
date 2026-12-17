import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PositionPrice } from '../components/investments/PositionPrice'
import { ChartLine, TrendingDown } from 'lucide-react'
import { Card } from '../components/dashboard/Card'
import { BigFigure } from '../components/dashboard/BigFigure'
import { Figure, ReturnLine } from '../components/investments/Figures'
import { EmptyState, Pending, ScreenHeader, NoticeBanner, cardClassName } from '../components/screen/Screen'
import { smallSecondaryButtonClassName } from '../components/buttons'
import { listPositions, type Position, type TradeKind } from '../investments/api'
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
import { readJson } from '../lib/http'

type Kind = 'crypto' | 'securities'
type Mark = {
  id: number
  asset_id: number
  date: string
  type: TradeKind
  symbol: string
  units: string | null
  unit_price: string | null
  gain?: string
  cash_amount: string
  commission: string
}
type Series = { purchases: Mark[]; points: { date: string; value: string }[]; marks: Mark[]; estimated: boolean }
const names = { buy: 'Compra', sell: 'Venta', dividend: 'Dividendo' }
const ranges = { '1M': '1M', '6M': '6M', YTD: 'YTD', '1Y': '1A', '5Y': '5A', MAX: 'MÁX' }
const tabs = {
  activos: 'Activos',
  estadisticas: 'Estadísticas',
  transacciones: 'Transacciones',
  eventos: 'Eventos',
}
const link =
  'inline-flex items-center min-h-11 text-sm font-semibold text-primary underline-offset-4 hover:underline'
const choice =
  'shrink-0 rounded-full px-3 min-h-11 text-sm font-semibold hover:bg-surface-2 aria-pressed:bg-primary aria-pressed:text-on-primary'

function Change({ amount, percent }: { amount?: string | null; percent?: string | null }) {
  if (amount == null) return <span aria-label="Cambio no disponible">—</span>
  return (
    <span className={'tabular-nums font-semibold ' + moneyColor(amount)}>
      {Number(amount) > 0 ? '↗ ' : Number(amount) < 0 ? '↘ ' : ''}
      {formatMoney(amount, { sign: true })} {percent != null && '(' + formatPercent(percent) + ')'}
    </span>
  )
}

function PortfolioChart({ points, marks }: Series) {
  const [cursor, setCursor] = useState<number | null>(null)
  if (!points.length) return null
  const selected = cursor == null ? points.length - 1 : Math.min(points.length - 1, cursor)
  const values = points.map((p) => Number(p.value))
  const min = values.reduce((a, b) => Math.min(a, b))
  const max = values.reduce((a, b) => Math.max(a, b))
  const x = (i: number) => (points.length === 1 ? 500 : (i * 1000) / (points.length - 1))
  const y = (i: number) => (max === min ? 104 : 192 - (176 * (values[i] - min)) / (max - min))
  const path = points.map((_, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(i)).join(' ')
  const dates = new Map(points.map((p, i) => [p.date, i]))
  const describe = (mark: Mark) =>
    [names[mark.type], mark.symbol, mark.units && formatUnits(mark.units), formatMoney(mark.cash_amount)]
      .filter(Boolean)
      .join(' · ')
  const previous = Math.max(0, points.length - 2)
  return (
    <div className="mt-4">
      <div aria-live="polite" className="min-h-12 text-sm text-ink-2">
        {formatDay(points[selected].date)} · <strong>{formatMoney(points[selected].value)}</strong>
        {marks
          .filter((m) => m.date === points[selected].date)
          .map((m) => (
            <span className="ml-2 inline-block" key={m.id}>
              {describe(m)}
            </span>
          ))}
      </div>
      <svg
        viewBox="0 0 1000 208"
        preserveAspectRatio="none"
        role="img"
        aria-label="Evolución diaria del valor de las posiciones en USD"
        className={'h-48 w-full touch-pan-y ' + (values.at(-1)! < values[0] ? 'text-critical' : 'text-good')}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          setCursor(
            Math.max(
              0,
              Math.min(points.length - 1, Math.round(((e.clientX - box.left) * (points.length - 1)) / box.width)),
            ),
          )
        }}
        onPointerLeave={() => setCursor(null)}
      >
        <defs>
          <linearGradient id="portfolio-area" x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".22" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".015" />
          </linearGradient>
        </defs>
        {[16, 104, 192].map((n) => (
          <path key={n} d={'M0 ' + n + 'H1000'} stroke="currentColor" opacity=".16" />
        ))}
        <path d={path + ' L1000 208 H0 Z'} fill="url(#portfolio-area)" />
        <path d={'M0 ' + y(previous) + 'H1000'} stroke="currentColor" strokeDasharray="6 6" opacity=".6" />
        <path d={path} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" strokeWidth="2.5" />
        {marks.map((m) => {
          const i = dates.get(m.date)
          return i === undefined ? null : (
            <circle key={m.id} cx={x(i)} cy={y(i)} r="6" fill="currentColor">
              <title>{describe(m)}</title>
            </circle>
          )
        })}
        <path d={'M' + x(selected) + ' 0V208'} stroke="currentColor" opacity=".5" />
        <circle cx={x(selected)} cy={y(selected)} r="7" fill="currentColor" />
      </svg>
      <input
        type="range"
        min={0}
        max={points.length - 1}
        value={selected}
        onChange={(e) => setCursor(Number(e.target.value))}
        className="sr-only focus:not-sr-only focus:w-full"
        aria-label="Explorar fechas del gráfico"
        aria-valuetext={formatDay(points[selected].date) + ' ' + formatMoney(points[selected].value)}
      />
      <div className="mt-2 flex justify-between text-xs text-ink-3">
        <span>{formatDay(points[0].date)}</span>
        {points.length > 1 && <span>{formatDay(points.at(-1)!.date)}</span>}
      </div>
    </div>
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
            aria-label="Activo"
            value={asset}
            onChange={(e) => setAsset(e.target.value)}
          >
            <option value="">Todos los Activos</option>
            {[...new Map(marks.map((m) => [m.asset_id, m.symbol]))].map(([id, symbol]) => (
              <option key={id} value={id}>
                {symbol}
              </option>
            ))}
          </select>
          <select
            className="min-h-11 rounded-lg bg-surface-2 px-3"
            aria-label="Operación"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="">Todas las operaciones</option>
            {Object.entries(names).map(([id, n]) => (
              <option key={id} value={id}>
                {n}
              </option>
            ))}
          </select>
        </div>
      )}
      {!visible.length && <p>No hay operaciones en esta selección.</p>}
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
                Variación desde la compra · <Change amount={m.gain} />
              </p>
            )}
            <p className="text-ink-2">
              {m.units && m.unit_price && formatUnits(m.units) + ' × ' + formatPrice(m.unit_price) + ' · '}
              {formatMoney(m.cash_amount)} · Comisión {formatMoney(m.commission)}
            </p>
          </div>
          <div className="flex gap-4">
            <Link className={link} to={'/investments/transactions/' + m.id + '/edit'}>
              Editar
            </Link>
            <Link className={link} to={'/investments/transactions/' + m.id + '/delete'}>
              Eliminar
            </Link>
          </div>
        </div>
      ))}
    </div>
  )
}

function Statistics({ positions }: { positions: Position[] }) {
  const total = positionTotals(positions).value
  if (!Number(total)) return <p>Sin valor para calcular la distribución.</p>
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
        <h2 className="font-semibold">Riesgo de concentración</h2>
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
        <h2 className="mb-4 font-semibold">Mapa de activos</h2>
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
      title="Valor de las posiciones"
      link={{ to: performancePath, text: 'Rendimiento' }}
    >
      <BigFigure amount={totals.value} />
      <div className="mt-3.5">
        <ReturnLine value={totals.return} suffix="sobre el costo" />
      </div>
      <p className="mt-2 text-[0.87rem] text-ink-3">
        {allAtClose
          ? 'A precios de cierre, sin el efectivo del bróker.'
          : 'Con tus precios de referencia, sin el efectivo del bróker.'}
      </p>
      <dl className="mt-5 grid grid-cols-1 gap-3">
        <Figure label="Costo de compra">{formatMoney(totals.cost)}</Figure>
        {totals.marketValue !== null && !allAtClose && (
          <Figure label="Valor a precios de cierre">{formatMoney(totals.marketValue)}</Figure>
        )}
      </dl>
      <p className="mt-4 text-[0.9rem] font-semibold text-ink-2">
        {totals.marketCount
          ? `Con cierre de mercado · ${totals.marketCount} de ${positions.length}`
          : 'Sin cotizaciones de mercado'}
      </p>
      {positions.length > 0 && positions.every(({ asset }) => asset.provider === 'sample') && (
        <p className="mt-1 text-[0.87rem] text-ink-3">
          El catálogo de ejemplo permite fijar precios en USD. Los precios estimados corresponden a tu última
          operación.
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
  const share = position.portfolioPercent === null ? 'No aplica' : `${position.portfolioPercent} %`
  const holding = `${unitsPhrase(position.units)} · costo promedio ${formatPrice(position.averageCost)}`

  return (
    <li className="py-3.5">
      <button
        type="button"
        className="flex w-full flex-wrap items-center justify-between gap-2 py-2 text-left text-sm md:hidden"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <b>
          <span className="sr-only">Detalles de </span>{asset.symbol} <span aria-hidden="true">{expanded ? '▴' : '▾'}</span>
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
                En {accounts.length} Cuentas:{' '}
                {accounts.map((item) => `${item.accountName} ${formatUnits(item.units)}`).join(' · ')}
              </p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Link
                to="/investments/transactions/sell"
                state={sellPresetOf(position)}
                aria-label={`Vender ${asset.symbol}`}
                className={smallSecondaryButtonClassName}
              >
                <TrendingDown size={17} aria-hidden="true" />
                Vender
              </Link>
              <Link
                to={`/investments/assets/${asset.id}/price`}
                className="inline-flex min-h-[44px] items-center text-[0.87rem] font-semibold text-primary underline underline-offset-2 hover:text-ink"
              >
                Corregir precio de {asset.symbol}
              </Link>
            </div>
          </div>
          <div className="max-w-[44%] wrap-anywhere text-right">
            <p className="text-[1rem] font-semibold tabular-nums">{formatMoney(position.value)}</p>
            <p className="mt-0.5 text-[0.87rem] font-semibold text-series">
              <span className="sr-only">Porcentaje del portafolio: </span>
              {share}
            </p>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm">
          <span>
            Cambio diario · <Change amount={position.dayChange} percent={position.dayChangePercent} />
          </span>
          <span>
            Ganancia · <Change {...returnOnCost(position.value, position.cost)} />
          </span>
        </div>
        <details className="mt-2">
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">
            Lotes de compra · {asset.symbol}
          </summary>
          <p className="mb-2 text-xs text-ink-3">
            Cada compra se compara con el precio actual sobre sus unidades originales, incluso si vendiste después.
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
  const range = Object.keys(ranges).find((k) => k === params.get('range')) ?? '1M'
  const tab = Object.keys(tabs).find((k) => k === params.get('tab') && !(crypto && k === 'eventos')) ?? 'activos'
  function choose(key: string, value: string) {
    const next = new URLSearchParams(params)
    next.set(key, value)
    setParams(next)
  }
  const buy = '/investments/transactions/buy?kind=' + kind
  const { state, retry } = useLoaded(
    async () => {
      const loadedAt = new Intl.DateTimeFormat('es-PA', {
        timeZone: 'America/Panama',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date())
      const history = (span: string) =>
        readJson<Series>('/api/investments/performance/series?kind=' + kind + '&range=' + span, {
          failed: 'No se pudo cargar la evolución.',
        })
      const [positions, series, all] = await Promise.all([
        listPositions(kind),
        history(range),
        crypto ? listPositions() : [],
      ])
      return { positions, series, all, loadedAt }
    },
    { scope: kind + range, reloadOn: revision },
  )
  const positions = state.status === 'ready' ? state.value.positions : []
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
        title={crypto ? 'Criptomonedas' : 'Inversiones'}
        intro={crypto ? 'Monedas digitales en USD' : 'Acciones y fondos en USD'}
        action={{ to: buy, label: 'Registrar compra' }}
      />
      <NoticeBanner notice={confirmation?.notice ?? null} />
      <nav className="mb-4 flex flex-wrap gap-x-5" aria-label="Herramientas de inversión">
        <Link className={link} to="/investments/summary">
          Resumen global
        </Link>
        <Link className={link} to={performancePath}>
          Rendimiento
        </Link>
        <Link className={link} to="/investments/transactions">
          Ver transacciones
        </Link>
        <Link className={link} to={crypto ? '/investments/dashboard' : '/investments/crypto'}>
          {crypto ? 'Inversiones' : 'Criptomonedas'}
        </Link>
      </nav>
      {state.status !== 'ready' ? (
        <Pending state={state} retry={retry} loading="Cargando tus Posiciones…" />
      ) : (
        <>
          <section className={cardClassName}>
            <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(15rem,1fr)_2fr]">
              <div className="min-w-0">
                <PositionsSummary positions={positions} />
                <p className="mt-2 text-xs text-ink-3">Consulta en USD · {state.value.loadedAt} (Panamá)</p>
                <p className="mt-4 text-sm">
                  Cambio diario · <Change amount={delta} percent={percent} />
                </p>
                <p className="text-xs text-ink-3">
                  {delta == null
                    ? 'Se necesitan dos cierres por Activo.'
                    : 'Entre los últimos dos cierres, con las unidades actuales.'}
                </p>
                {crypto && (
                  <p className="mt-3 text-sm">
                    {formatPercent(
                      percentOf(toCents(totals.value), toCents(positionTotals(state.value.all).value)),
                    ).replace(/^\+/, '')}{' '}
                    del total de posiciones
                  </p>
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap gap-1">
                  {Object.entries(ranges).map(([k, v]) => (
                    <button
                      key={k}
                      className={choice}
                      aria-pressed={range === k}
                      onClick={() => choose('range', k)}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <PortfolioChart key={range} {...state.value.series} />
                {state.value.series.estimated && (
                  <p className="mt-2 text-xs text-ink-3">
                    Serie estimada en las fechas sin cotización, según la última operación.
                  </p>
                )}
              </div>
            </div>
          </section>
          <div className="my-4 flex flex-wrap gap-1">
            {Object.entries(tabs)
              .filter(([k]) => !crypto || k !== 'eventos')
              .map(([k, v]) => (
                <button key={k} className={choice} aria-pressed={tab === k} onClick={() => choose('tab', k)}>
                  {v}
                </button>
              ))}
          </div>
          <section className={cardClassName} aria-label="Posiciones">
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
                  title="Aún no tienes Posiciones"
                  text="Registra una compra en tu Cuenta de inversión para ver aquí su valor."
                  action={{ to: buy, label: 'Registrar tu primera compra' }}
                />
              ))}
            {tab === 'activos' && positions.length > 0 && (
              <Link className={link} to={buy}>
                Registrar otra compra
              </Link>
            )}
            {tab === 'estadisticas' && <Statistics positions={positions} />}
            {tab === 'transacciones' && <TransactionsTab key={range} marks={state.value.series.marks} />}
            {tab === 'eventos' && (
              <>
                <h2 className="mb-3 font-semibold">Dividendos registrados en el periodo</h2>
                <TransactionsTab lots marks={state.value.series.marks.filter((m) => m.type === 'dividend')} />
              </>
            )}
          </section>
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
