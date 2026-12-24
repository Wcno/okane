import type { ExcelSheet } from '../components/ExcelButton'
import { names, type Mark, type Series } from './history'
import type { Position } from './api'
import { isCrypto } from './crypto'
import type { InvestmentsDashboard } from './portfolio'
import { priceOrigin } from './presentation'
import { returnOnCost } from './valuation'
import { t } from '../i18n/t'

const numeric = (value: string | null | undefined) => (value == null ? null : Number(value))

export function transactionSheet(marks: Mark[]): ExcelSheet {
  return {
    name: t('Transacciones'),
    headers: [t('Fecha'), t('Símbolo'), t('Operación'), t('Unidades'), t('Precio (USD)'), t('Importe (USD)'), t('Comisión (USD)')],
    rows: marks.map((m) => [
      m.date,
      m.symbol,
      names[m.type],
      numeric(m.units),
      numeric(m.unit_price),
      Number(m.cash_amount),
      Number(m.commission),
    ]),
  }
}

export function portfolioSheets(
  positions: Position[],
  series: Series,
  dashboard?: InvestmentsDashboard,
): ExcelSheet[] {
  const sheets: ExcelSheet[] = []
  if (dashboard) {
    sheets.push(
      {
        name: t('Resumen'),
        headers: [
          t('Fecha'),
          t('Valor total (USD)'),
          t('Efectivo (USD)'),
          t('Posiciones (USD)'),
          t('Aporte neto (USD)'),
          t('Rendimiento (USD)'),
        ],
        rows: [
          [
            dashboard.asOf,
            Number(dashboard.value),
            Number(dashboard.cash),
            Number(dashboard.positionsValue),
            Number(dashboard.netContribution),
            Number(dashboard.return.amount),
          ],
        ],
      },
      {
        name: t('Cuentas'),
        headers: [
          t('Cuenta'),
          t('Estado'),
          t('Valor (USD)'),
          t('Efectivo (USD)'),
          t('Posiciones (USD)'),
          t('Aporte neto (USD)'),
          t('Rendimiento (USD)'),
        ],
        rows: dashboard.accounts.map((a) => [
          a.name,
          a.archived ? t('Archivada') : t('Activa'),
          Number(a.value),
          Number(a.cash),
          Number(a.positionsValue),
          Number(a.netContribution),
          Number(a.return.amount),
        ]),
      },
    )
  }
  sheets.push(
    {
      name: t('Posiciones'),
      headers: [
        t('Cartera'),
        t('Símbolo'),
        t('Activo'),
        t('Mercado'),
        t('Unidades'),
        t('Costo (USD)'),
        t('Costo promedio (USD)'),
        t('Precio (USD)'),
        t('Fecha del precio'),
        t('Origen'),
        t('Valor (USD)'),
        t('Ganancia (USD)'),
        t('Cambio diario (USD)'),
        t('Peso (%)'),
      ],
      rows: positions.map((p) => [
        isCrypto(p.asset) ? t('Criptomonedas') : t('Bolsa de valores'),
        p.asset.symbol,
        p.asset.name,
        p.asset.market,
        Number(p.units),
        Number(p.cost),
        Number(p.averageCost),
        Number(p.price.value),
        p.price.date,
        priceOrigin(p.price, p.asset.provider),
        Number(p.value),
        Number(returnOnCost(p.value, p.cost).amount),
        numeric(p.dayChange),
        numeric(p.portfolioPercent),
      ]),
    },
    {
      name: t('Evolución'),
      headers: dashboard
        ? [t('Fecha'), t('Valor total (USD)'), t('Efectivo (USD)'), t('Posiciones (USD)'), t('Aporte neto (USD)')]
        : [t('Fecha'), t('Posiciones (USD)')],
      rows: series.points.map((p) =>
        dashboard
          ? [p.date, Number(p.value), Number(p.cash), Number(p.positions_value), Number(p.net_contribution)]
          : [p.date, Number(p.value)],
      ),
    },
    transactionSheet(series.history),
  )
  return sheets
}
