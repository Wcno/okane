import { useState } from 'react'
import { choice, shortRange, names, ranges, type Series, type Mark } from '../../investments/history'
import { formatMoney } from '../../lib/money'
import { formatDay } from '../../lib/dates'
import { formatUnits } from '../../investments/presentation'
import { t } from '../../i18n/t'

export function PortfolioHistory({
  range,
  series,
  onSelect,
  hasCloses,
  global = false,
}: {
  range: string
  series: Series
  onSelect: (range: string) => void
  hasCloses: boolean
  global?: boolean
}) {
  return (
    <>
      <div className="flex flex-wrap gap-1">
        {Object.entries(ranges).map(([k, v]) => (
          <button
            key={k}
            disabled={!hasCloses && shortRange(k)}
            className={choice + ' disabled:opacity-50 disabled:cursor-not-allowed'}
            aria-pressed={range === k}
            onClick={() => onSelect(k)}
          >
            {v}
          </button>
        ))}
      </div>
      {!hasCloses && (
        <p className="mt-2 text-xs text-ink-2">{t('1D y 1W se habilitan al recibir cierres de mercado.')}</p>
      )}
      <PortfolioChart key={range} global={global} {...series} />
      {series.estimated && (
        <p className="mt-2 text-xs text-ink-3">
          {t('Serie estimada en las fechas sin cotización, según la última operación.')}
        </p>
      )}

      {range === '1D' && (
        <p className="mt-2 text-xs text-ink-3">{t('Valor al cierre de ayer y valoración de hoy. Sin datos intradía.')}</p>
      )}
    </>
  )
}
function PortfolioChart({ points, marks, global }: Series & { global: boolean }) {
  const [cursor, setCursor] = useState<number | null>(null)
  if (!points.length) return null
  const selected = cursor == null ? points.length - 1 : Math.min(points.length - 1, cursor)
  const values = points.map((p) => Number(p.value))
  const low = values.reduce((a, b) => Math.min(a, b))
  const high = values.reduce((a, b) => Math.max(a, b))
  const middle = (low + high) / 2
  const padding = Math.max((high - low) / 2, Math.abs(middle) * 0.025, 0.01)
  const min = middle - padding
  const max = middle + padding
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
      <div className="flex items-stretch">
        <div className="flex flex-col justify-between py-[8px] text-right text-xs tabular-nums text-ink-2">
          {[max, middle, min].map((tick, index) => (
            <span key={index}>{formatMoney(tick.toFixed(2))}</span>
          ))}
        </div>
        <div className="relative mx-2 min-w-0 flex-1">
          <svg
            viewBox="0 0 1000 208"
            preserveAspectRatio="none"
            role="img"
            aria-label={
              global
                ? t('Evolución diaria del portafolio con efectivo en USD')
                : t('Evolución diaria del valor de las posiciones en USD')
            }
            className={'h-48 w-full touch-pan-y ' + (values.at(-1)! < values[0] ? 'text-critical' : 'text-good')}
            onPointerMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect()
              setCursor(
                Math.max(
                  0,
                  Math.min(
                    points.length - 1,
                    Math.round(((e.clientX - box.left) * (points.length - 1)) / box.width),
                  ),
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

            <path d={'M' + x(selected) + ' 0V208'} stroke="currentColor" opacity=".5" />
            {marks
              .filter((m) => m.type !== 'buy')
              .map((m) => {
                const i = dates.get(m.date)
                return i === undefined ? null : (
                  <rect key={m.id} x={x(i) - 7} y={y(i) - 6} width="14" height="12" stroke="white" fill="#98520a">
                    <title>{describe(m)}</title>
                  </rect>
                )
              })}
            <circle cx={x(selected)} cy={y(selected)} r="7" fill="currentColor" />
          </svg>
          {Array.from(new Set(marks.filter((m) => m.type === 'buy').map((m) => m.date))).map((day) => {
            const i = dates.get(day)
            if (i === undefined) return null
            return (
              <span
                key={day}
                aria-hidden="true"
                className="pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-blue-600 shadow-sm ring-1 ring-blue-950/50"
                style={{ left: x(i) / 10 + '%', top: (y(i) * 100) / 208 + '%' }}
              />
            )
          })}
        </div>
      </div>
      {marks.some((m) => m.type === 'buy') && (
        <div className="mt-2 flex items-center gap-2 text-xs text-ink-2">
          <span className="size-2.5 rounded-full bg-blue-600 ring-1 ring-white" />
          {t('Compras')}
        </div>
      )}
      <input
        type="range"
        min={0}
        max={points.length - 1}
        value={selected}
        onChange={(e) => setCursor(Number(e.target.value))}
        className="sr-only focus:not-sr-only focus:w-full"
        aria-label={t('Explorar fechas del gráfico')}
        aria-valuetext={formatDay(points[selected].date) + ' ' + formatMoney(points[selected].value)}
      />
      <div className="mt-2 flex justify-between text-xs text-ink-3">
        <span>{formatDay(points[0].date)}</span>
        {points.length > 1 && <span>{formatDay(points.at(-1)!.date)}</span>}
      </div>
    </div>
  )
}
