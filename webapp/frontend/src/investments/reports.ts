import type { ExcelSheet } from '../components/ExcelButton'
import { names, type Mark, type Series } from './history'
import type { Position } from './api'
import { isCrypto } from './crypto'
import type { InvestmentsDashboard } from './portfolio'
import { priceOrigin } from './presentation'
import { returnOnCost } from './valuation'

const numeric = (value: string | null | undefined) => (value == null ? null : Number(value))

export function transactionSheet(marks: Mark[]): ExcelSheet {
  return {
    name: 'Transacciones',
    headers: ['Fecha', 'Símbolo', 'Operación', 'Unidades', 'Precio (USD)', 'Importe (USD)', 'Comisión (USD)'],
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
        name: 'Resumen',
        headers: [
          'Fecha',
          'Valor total (USD)',
          'Efectivo (USD)',
          'Posiciones (USD)',
          'Aporte neto (USD)',
          'Rendimiento (USD)',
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
        name: 'Cuentas',
        headers: [
          'Cuenta',
          'Estado',
          'Valor (USD)',
          'Efectivo (USD)',
          'Posiciones (USD)',
          'Aporte neto (USD)',
          'Rendimiento (USD)',
        ],
        rows: dashboard.accounts.map((a) => [
          a.name,
          a.archived ? 'Archivada' : 'Activa',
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
      name: 'Posiciones',
      headers: [
        'Cartera',
        'Símbolo',
        'Activo',
        'Mercado',
        'Unidades',
        'Costo (USD)',
        'Costo promedio (USD)',
        'Precio (USD)',
        'Fecha del precio',
        'Origen',
        'Valor (USD)',
        'Ganancia (USD)',
        'Cambio diario (USD)',
        'Peso (%)',
      ],
      rows: positions.map((p) => [
        isCrypto(p.asset) ? 'Criptomonedas' : 'Bolsa de valores',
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
      name: 'Evolución',
      headers: dashboard
        ? ['Fecha', 'Valor total (USD)', 'Efectivo (USD)', 'Posiciones (USD)', 'Aporte neto (USD)']
        : ['Fecha', 'Posiciones (USD)'],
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
