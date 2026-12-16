import { Coins, Plus, TrendingDown } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { smallSecondaryButtonClassName } from '../components/buttons'
import { BigFigure } from '../components/dashboard/BigFigure'
import { Card } from '../components/dashboard/Card'
import { Figure, ReturnLine } from '../components/investments/Figures'
import { PositionPrice } from '../components/investments/PositionPrice'
import { EmptyState, Pending, ScreenHeader } from '../components/screen/Screen'
import { listPositions } from '../investments/api'
import { cryptoSummary, type CryptoHolding, type CryptoSummary } from '../investments/crypto'
import {
  describeAsset,
  distributionTone,
  formatPrice,
  formatUnits,
  unitsPhrase,
} from '../investments/presentation'
import { buyPresetOf, sellPresetOf } from '../investments/tradePreset'
import { formatMoney } from '../lib/money'
import { useLoaded } from '../lib/useLoaded'

const title = 'Criptomonedas'
const intro = 'Lo que tienes en criptomonedas: cuánto vale, cuánto te costó y cuánto ha rendido.'
const buyPath = '/investments/transactions/buy'

const share = (percent: string | null) => (percent === null ? 'No aplica' : `${percent} %`)

/** What the cryptocurrencies are worth together, what they cost and their share of every Position. */
function SummaryCard({ summary }: { summary: CryptoSummary }) {
  return (
    <Card summary id="crypto-value" title="Valor en criptomonedas" link={{ to: '/investments/positions', text: 'Posiciones' }}>
      <BigFigure amount={summary.value} />
      <div className="mt-3.5">
        <ReturnLine value={summary.return} suffix="sobre lo que te costaron" />
      </div>
      {summary.estimated && (
        <p className="mt-2 max-w-[52ch] text-[0.87rem] text-ink-3">
          Algunos precios son estimados: vienen de tu última operación. Corrígelos para valorar con tu precio.
        </p>
      )}
      <dl className="mt-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <Figure label="Costo" hint="Lo que pagaste por lo que aún tienes">
          {formatMoney(summary.cost)}
        </Figure>
        <Figure label="Del portafolio" hint="Parte del valor de tus Posiciones">
          {share(summary.portfolioPercent)}
        </Figure>
      </dl>
    </Card>
  )
}

function HoldingRow({ holding, tone, onChange }: { holding: CryptoHolding; tone: string; onChange: () => void }) {
  const { position } = holding
  const { asset, accounts } = position

  return (
    <li className="py-3.5">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-2 size-2.5 shrink-0 rounded-full" style={{ backgroundColor: tone }} />
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-[1.05rem] font-semibold">{describeAsset(asset)}</h3>
          <p className="mt-0.5 break-words text-[0.87rem] leading-snug text-ink-3">
            {unitsPhrase(position.units)} · costo promedio {formatPrice(position.averageCost)}
          </p>
          <PositionPrice position={position} onChange={onChange} />
          {accounts.length > 1 && (
            <p className="mt-0.5 break-words text-[0.87rem] leading-snug text-ink-3">
              En {accounts.length} Cuentas:{' '}
              {accounts.map((item) => `${item.accountName} ${formatUnits(item.units)}`).join(' · ')}
            </p>
          )}
          <div className="mt-1.5">
            <ReturnLine value={holding.return} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
            <Link
              to={buyPath}
              state={buyPresetOf(position)}
              aria-label={`Comprar más ${asset.symbol}`}
              className={smallSecondaryButtonClassName}
            >
              <Plus size={17} aria-hidden="true" />
              Comprar más
            </Link>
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
            <span className="sr-only">Parte de tus criptomonedas: </span>
            {share(holding.cryptoPercent)}
          </p>
        </div>
      </div>
    </li>
  )
}

/**
 * Each cryptocurrency held, under one segmented bar of how their value splits.
 * A cryptocurrency keeps its hue by its place in order of id, not by its rank, as in the distribution.
 */
function HoldingsCard({ summary, onChange }: { summary: CryptoSummary; onChange: () => void }) {
  const { holdings } = summary
  const ids = holdings.map((holding) => holding.position.asset.id).sort((first, second) => first - second)
  const tones = holdings.map((holding) => distributionTone(ids.indexOf(holding.position.asset.id)))
  const total = holdings.reduce((sum, holding) => sum + Number(holding.position.value), 0)

  return (
    <Card id="crypto-holdings" title="Tus criptomonedas">
      {total > 0 && (
        <div aria-hidden="true" className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full">
          {holdings.map((holding, index) => (
            <span
              key={holding.position.asset.id}
              className="h-full min-w-1 rounded-full"
              style={{ flexGrow: Number(holding.position.value) / total, flexBasis: 0, backgroundColor: tones[index] }}
            />
          ))}
        </div>
      )}
      <ul className="mt-2 divide-y divide-line">
        {holdings.map((holding, index) => (
          <HoldingRow key={holding.position.asset.id} holding={holding} tone={tones[index]} onChange={onChange} />
        ))}
      </ul>
    </Card>
  )
}

/** The cryptocurrencies among the Positions, apart from stocks and funds (docs/spec.md, story 80). */
export function Crypto() {
  const [revision, setRevision] = useState(0)
  const { state, retry } = useLoaded(async () => cryptoSummary(await listPositions()), { reloadOn: revision })
  const hasHoldings = state.status === 'ready' && state.value.holdings.length > 0

  return (
    <>
      <ScreenHeader
        title={title}
        intro={intro}
        // With nothing held, the empty state already asks for the first purchase.
        action={hasHoldings ? { to: buyPath, label: 'Registrar compra' } : undefined}
      />

      {state.status !== 'ready' ? (
        <Pending state={state} retry={retry} loading="Cargando tus criptomonedas…" />
      ) : state.value.holdings.length === 0 ? (
        <EmptyState
          icon={Coins}
          title="Aún no tienes criptomonedas"
          text="Registra la compra de una criptomoneda, como BTC/USD, en tu Cuenta de inversión. Aquí verás cuánto vale, cuánto te costó y cuánto ha rendido."
          action={{ to: buyPath, label: 'Registrar tu primera compra' }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-5">
          <div className="min-w-0 lg:col-span-5">
            <SummaryCard summary={state.value} />
          </div>
          <div className="min-w-0 lg:col-span-7">
            <HoldingsCard summary={state.value} onChange={() => setRevision((n) => n + 1)} />
          </div>
        </div>
      )}
    </>
  )
}
