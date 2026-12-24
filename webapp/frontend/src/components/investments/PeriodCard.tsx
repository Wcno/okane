import { useState } from 'react'
import { ExcelButton } from '../ExcelButton'
import { getPerformance } from '../../investments/portfolio'
import { formatDay, isCalendarDay, todayInPanama } from '../../lib/dates'
import { useLoaded } from '../../lib/useLoaded'
import { Card } from '../dashboard/Card'
import { Money } from '../Money'
import { Pending } from '../screen/Screen'
import { TextField } from '../TextField'
import { Figure, ReturnLine } from './Figures'
import { t } from '../../i18n/t'

const firstDayOfMonth = () => `${todayInPanama().slice(0, 8)}01`

function Period({ from }: { from: string }) {
  const { state, retry } = useLoaded(() => getPerformance(from), { scope: from })

  if (state.status !== 'ready') return <Pending state={state} retry={retry} loading={t('Calculando el período…')} />
  const { period, accounts, positions } = state.value
  if (period === null) return null

  return (
    <>
      <div className="mt-4">
        <ReturnLine
          value={{ amount: period.return, percent: null }}
          suffix={t('del {from} al {to}', { from: formatDay(period.from), to: formatDay(period.to) })}
        />
      </div>
      <dl className="mt-4 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <Figure label={t('Acumulado al cierre')} hint={t('Al final del {to}', { to: formatDay(period.to) })}>
          <Money amount={period.closingReturn} signed />
        </Figure>
        <Figure label={t('Acumulado al inicio')} hint={t('Al final del día anterior al período')}>
          <Money amount={period.openingReturn} signed />
        </Figure>
      </dl>
      <div className="mt-4">
        <ExcelButton
          filename={'rendimiento-' + period.from + '-' + period.to}
          sheets={() => [
            {
              name: t('Período'),
              headers: [t('Desde'), t('Hasta'), t('Acumulado inicial (USD)'), t('Acumulado final (USD)'), t('Rendimiento (USD)')],
              rows: [
                [
                  period.from,
                  period.to,
                  Number(period.openingReturn),
                  Number(period.closingReturn),
                  Number(period.return),
                ],
              ],
            },
            {
              name: t('Cuentas al cierre'),
              headers: [t('Cuenta'), t('Aporte neto (USD)'), t('Valor (USD)'), t('Rendimiento acumulado (USD)')],
              rows: accounts.map((a) => [
                a.name,
                Number(a.netContribution),
                Number(a.value),
                Number(a.return.amount),
              ]),
            },
            {
              name: t('Posiciones al cierre'),
              headers: [t('Símbolo'), t('Activo'), t('Unidades'), t('Costo (USD)'), t('Valor (USD)'), t('Ganancia (USD)')],
              rows: positions.map((p) => [
                p.asset.symbol,
                p.asset.name,
                Number(p.units),
                Number(p.cost),
                Number(p.value),
                Number(p.gain),
              ]),
            },
          ]}
        />
      </div>
    </>
  )
}

/**
 * The Return of a period is the cumulative Return at its close minus the one at its start,
 * so an Aporte made during the period is not counted as Return.
 */
export function PeriodCard() {
  const [from, setFrom] = useState(firstDayOfMonth)
  const today = todayInPanama()
  const valid = isCalendarDay(from) && from <= today

  return (
    <Card id="period-return" title={t('Rendimiento del período')}>
      <div className="mt-3 max-w-[16rem]">
        <TextField
          id="period-from"
          label={t('Desde')}
          type="date"
          max={today}
          value={from}
          onChange={(event) => setFrom(event.target.value)}
          errors={valid ? undefined : [t('Elige un día que no sea futuro.')]}
        />
      </div>
      {valid && <Period from={from} />}
    </Card>
  )
}
