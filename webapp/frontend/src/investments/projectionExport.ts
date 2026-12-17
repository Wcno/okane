import type { ExcelSheet } from '../components/ExcelButton'
import type { Projection } from './projection'
import { ratioToPercent } from './projectionForm'
import { scenarioName } from './projectionPresentation'

const basisNames: Record<Projection['source']['basis'], string> = {
  balance: 'Saldo de la Cuenta',
  valuation: 'Efectivo más Posiciones a Precios de referencia',
}

const accountTypeNames = { savings: 'ahorro', investment: 'inversión' } as const

/** What the projection starts from: the selection, its value and the day of that value. */
export function sourceRows(source: Projection['source']): (string | number)[][] {
  const selection =
    source.account === null
      ? 'Portafolio de inversión completo'
      : `${source.account.name} (${accountTypeNames[source.account.type]})`
  return [
    ['Selección', selection],
    ['Valor actual', Number(source.value)],
    ['Fecha del valor', source.asOf],
    ['Origen del valor', basisNames[source.basis]],
    ['Precios estimados', source.estimated ? 'Sí' : 'No'],
  ]
}

export const SCENARIO_HEADERS = [
  'Escenario',
  'Capital inicial',
  'Aporte mensual',
  'Plazo en meses',
  'Tasa anual (%)',
  'Capital aportado',
  'Capital final',
  'Resultado',
]

/** One row per scenario, with the figures of its result card. */
export function scenarioRows(projection: Projection): (string | number)[][] {
  return projection.scenarios.map((scenario, position) => [
    scenarioName(position),
    Number(scenario.initialCapital),
    Number(scenario.monthlyContribution),
    scenario.months,
    Number(ratioToPercent(scenario.annualRate)),
    Number(scenario.contributed),
    Number(scenario.finalCapital),
    Number(scenario.result),
  ])
}

/** The monthly table: one row per month, the capital and what was contributed of every scenario; empty after a shorter one ends. */
export function monthlySheet(projection: Projection): ExcelSheet {
  const months = Math.max(0, ...projection.scenarios.map((scenario) => scenario.months))
  const headers = [
    'Mes',
    ...projection.scenarios.flatMap((_, position) => [`${scenarioName(position)}: capital`, `${scenarioName(position)}: aportado`]),
  ]
  const rows = Array.from({ length: months }, (_, index) => [
    index + 1,
    ...projection.scenarios.flatMap((scenario) => {
      const point = scenario.series[index]
      return point ? [Number(point.capital), Number(point.contributed)] : [null, null]
    }),
  ])
  return { name: 'Evolución mensual', headers, rows }
}

/** The projection on screen, as the sheets of a workbook. */
export function projectionSheets(projection: Projection): ExcelSheet[] {
  return [
    { name: 'Escenarios', headers: SCENARIO_HEADERS, rows: scenarioRows(projection) },
    monthlySheet(projection),
    { name: 'Punto de partida', headers: ['Concepto', 'Valor'], rows: sourceRows(projection.source) },
  ]
}
