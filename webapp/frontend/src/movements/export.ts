import type { Account } from '../accounts/api'
import { categoryById } from '../categories/catalog'
import type { ExcelSheet } from '../components/ExcelButton'
import { sourceName } from '../incomeSources/catalog'
import { cashMoved } from '../investments/presentation'
import { allPages } from '../lib/allPages'
import { sumAmounts } from '../lib/decimal'
import { MOVEMENT_TYPES, listMovements, movementKey, onlyIncomes, type Movement, type MovementFilter, type MovementType } from './api'
import { movementTypeFilterNames } from './presentation'
import { t } from '../i18n/t'

/** The type of one line, in the singular. */
const typeNames: Record<MovementType, string> = {
  expense: t('Gasto'),
  income: t('Ingreso'),
  transfer: t('Transferencia'),
  buy: t('Compra'),
  sell: t('Venta'),
  dividend: t('Dividendo'),
}

export const MOVEMENT_HEADERS = [
  t('Fecha'),
  t('Tipo'),
  t('Descripción'),
  t('Cuenta'),
  t('Cuenta destino'),
  t('Categoría o Fuente'),
  t('Activo'),
  t('Nombre del Activo'),
  t('Unidades'),
  t('Precio unitario'),
  t('Comisión'),
  t('Monto'),
]

const accountName = (accounts: Map<number, Account>, id: number) => accounts.get(id)?.name ?? t('Cuenta {id}', { id })

/** What a line moved, signed as the screen shows it: an Expense and a purchase take money out; a Transfer only moves it. */
export function signedAmount(movement: Movement): string {
  switch (movement.type) {
    case 'expense':
      return sumAmounts([`-${movement.record.amount}`])
    case 'income':
    case 'transfer':
      return movement.record.amount
    default: {
      const cash = cashMoved(movement.record)
      return movement.type === 'buy' ? sumAmounts([`-${cash}`]) : cash
    }
  }
}

const numberOrNull = (value: string | null) => (value === null ? null : Number(value))

/** One row of the Movements sheet, in the order of MOVEMENT_HEADERS. */
export function movementRow(movement: Movement, accounts: Map<number, Account>): (string | number | null)[] {
  const amount = Number(signedAmount(movement))
  switch (movement.type) {
    case 'expense': {
      const record = movement.record
      return [movement.date, typeNames.expense, record.description || null, accountName(accounts, record.accountId), null, categoryById(record.categoryId).name, null, null, null, null, null, amount]
    }
    case 'income': {
      const record = movement.record
      return [movement.date, typeNames.income, record.description || null, accountName(accounts, record.accountId), null, sourceName(record.incomeSourceId), null, null, null, null, null, amount]
    }
    case 'transfer': {
      const record = movement.record
      return [
        movement.date,
        typeNames.transfer,
        record.description || null,
        accountName(accounts, record.sourceAccountId),
        accountName(accounts, record.destinationAccountId),
        null,
        null,
        null,
        null,
        null,
        null,
        amount,
      ]
    }
    default: {
      const record = movement.record
      return [
        movement.date,
        typeNames[movement.type],
        null,
        accountName(accounts, record.accountId),
        null,
        null,
        record.asset.symbol,
        record.asset.name,
        numberOrNull(record.units),
        numberOrNull(record.unitPrice),
        movement.type === 'dividend' ? null : Number(record.commission),
        amount,
      ]
    }
  }
}

/** How many lines of each type, and what they add up to, in the order the filter lists the types. */
export function movementTotals(movements: Movement[]): (string | number)[][] {
  const rows: (string | number)[][] = []
  for (const type of MOVEMENT_TYPES) {
    const ofType = movements.filter((movement) => movement.type === type)
    if (ofType.length === 0) continue
    rows.push([movementTypeFilterNames[type], ofType.length, Number(sumAmounts(ofType.map(signedAmount)))])
  }
  // A Transfer moves money between the User's own Accounts: the net leaves it out.
  const net = movements.filter((movement) => movement.type !== 'transfer')
  if (net.length > 0) rows.push([t('Neto sin transferencias'), net.length, Number(sumAmounts(net.map(signedAmount)))])
  return rows
}

/** The filter the file was made with, so whoever opens it knows what it covers. */
export function filterRows(filter: MovementFilter, accounts: Map<number, Account>): string[][] {
  const types = filter.types.length === 0 ? t('Todos') : filter.types.map((type) => movementTypeFilterNames[type]).join(', ')
  const rows = [
    [t('Tipos'), types],
    [t('Cuenta'), filter.accountId === null ? t('Todas') : accountName(accounts, filter.accountId)],
    [t('Desde'), filter.from || t('Sin límite')],
    [t('Hasta'), filter.to || t('Sin límite')],
  ]
  if (filter.incomeSource !== null && onlyIncomes(filter.types)) {
    rows.push([t('Fuente de ingreso'), filter.incomeSource === 'none' ? sourceName(null) : sourceName(filter.incomeSource)])
  }
  return rows
}

/** The sheets of a list of Movements already read. */
export function movementSheets(movements: Movement[], filter: MovementFilter, accounts: Map<number, Account>): ExcelSheet[] {
  return [
    { name: t('Movimientos'), headers: MOVEMENT_HEADERS, rows: movements.map((movement) => movementRow(movement, accounts)) },
    { name: t('Totales'), headers: [t('Tipo'), t('Movimientos'), t('Total')], rows: movementTotals(movements) },
    { name: t('Filtros'), headers: [t('Filtro'), t('Valor')], rows: filterRows(filter, accounts) },
  ]
}

/** Every Movement the filter matches, every page of it, newest first, as the sheets of a workbook. */
export async function exportMovements(filter: MovementFilter, accounts: Map<number, Account>): Promise<ExcelSheet[]> {
  const movements = await allPages((page) => listMovements(filter, page), movementKey)
  return movementSheets(movements, filter, accounts)
}
