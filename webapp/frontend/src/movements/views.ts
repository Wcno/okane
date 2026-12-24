import { ArrowDownToLine, ArrowLeftRight, ChartLine, ReceiptText, type LucideIcon } from 'lucide-react'
import { NEEDS_AN_ACCOUNT_FOR_EXPENSE } from '../expenses/presentation'
import { NEEDS_AN_ACCOUNT_FOR_INCOME } from '../incomes/presentation'
import { NEEDS_TWO_ACCOUNTS } from '../transfers/presentation'
import type { MovementType } from './api'
import { t } from '../i18n/t'

export const INVESTMENT_TYPES: MovementType[] = ['buy', 'sell', 'dividend']

/** What the User needs before a record can be registered: money Accounts, or two Accounts to move between. */
export type Need = 'money' | 'transfers'

export interface Create {
  to: string
  label: string
  shortLabel?: string
  needs?: Need
}

const income: Create = { to: '/incomes/create', label: t('Registrar ingreso'), shortLabel: t('Registrar'), needs: 'money' }
const transfer: Create = { to: '/transfers/create', label: t('Nueva transferencia'), shortLabel: t('Nueva'), needs: 'transfers' }
const purchase: Create = { to: '/investments/transactions/buy', label: t('Comprar activo'), shortLabel: t('Comprar') }
const dividend: Create = { to: '/investments/transactions/dividend', label: t('Registrar dividendo') }

/** What an address with nothing registered asks for first, and what it asks for instead when an Account is missing. */
interface FirstRecord {
  create: Create
  withoutAccount?: { to: string; label: string; note?: string }
}

const firstAccount = { to: '/accounts/create', label: t('Crear tu primera cuenta') }

/**
 * One address of the Movements screen. `/movements` shows every type; the
 * routes each kind of record always had open the same screen with their type
 * chosen, so their links, bookmarks and "back to the list" keep working.
 */
export interface MovementView {
  /** The types chosen when the address names none; empty is every type. */
  types: MovementType[]
  title: string
  intro: string
  icon: LucideIcon
  loading: string
  /** "Mostrando 50 de 51 gastos." */
  noun: string
  empty: { title: string; text: string }
  /**
   * The primary action of the header. The shell already offers "Registrar gasto"
   * everywhere, so the views of Gastos and of every type have none of their own.
   */
  create: Create | null
  /** Smaller links to register the other kinds of record. */
  others: Create[]
  first: FirstRecord
}

export type MovementViewName = 'all' | 'expense' | 'income' | 'transfer' | 'investments'

export const movementViews: Record<MovementViewName, MovementView> = {
  all: {
    types: [],
    title: t('Movimientos'),
    intro: t('Tus gastos, ingresos, transferencias y operaciones de inversión, del más reciente al más antiguo.'),
    icon: ArrowLeftRight,
    loading: t('Cargando tus movimientos…'),
    noun: t('movimientos'),
    empty: {
      title: t('Aún no registras movimientos'),
      text: t('Cuando registres un gasto, un ingreso, una transferencia o una operación de inversión, aparecerá aquí.'),
    },
    create: null,
    others: [income, transfer, purchase, dividend],
    first: {
      create: { to: '/expenses/create', label: t('Registrar un gasto'), needs: 'money' },
      withoutAccount: firstAccount,
    },
  },
  expense: {
    types: ['expense'],
    title: t('Gastos'),
    intro: t('Lo que has gastado, del más reciente al más antiguo.'),
    icon: ReceiptText,
    loading: t('Cargando tus gastos…'),
    noun: t('gastos'),
    empty: {
      title: t('Aún no registras gastos'),
      text: t('Anota el último que hiciste: el monto, su Categoría y la Cuenta de la que salió. El Saldo de esa Cuenta baja al instante.'),
    },
    create: null,
    others: [],
    first: {
      create: { to: '/expenses/create', label: t('Registrar tu primer gasto'), needs: 'money' },
      withoutAccount: { ...firstAccount, note: NEEDS_AN_ACCOUNT_FOR_EXPENSE },
    },
  },
  income: {
    types: ['income'],
    title: t('Ingresos'),
    intro: t('El dinero que ha entrado a tus Cuentas, del más reciente al más antiguo.'),
    icon: ArrowDownToLine,
    loading: t('Cargando tus ingresos…'),
    noun: t('ingresos'),
    empty: {
      title: t('Aún no registras ingresos'),
      text: t('Anota el último que recibiste: el monto y la Cuenta a la que entró. El Saldo de esa Cuenta sube al instante.'),
    },
    create: income,
    others: [],
    first: {
      create: { to: '/incomes/create', label: t('Registrar tu primer ingreso'), needs: 'money' },
      withoutAccount: { ...firstAccount, note: NEEDS_AN_ACCOUNT_FOR_INCOME },
    },
  },
  transfer: {
    types: ['transfer'],
    title: t('Transferencias'),
    intro: t('El dinero que moviste entre tus Cuentas, del más reciente al más antiguo.'),
    icon: ArrowLeftRight,
    loading: t('Cargando tus transferencias…'),
    noun: t('transferencias'),
    empty: {
      title: t('Aún no registras transferencias'),
      text: t('Mueve dinero de una Cuenta a otra, por ejemplo al ahorro o a tu Cuenta de inversión. No cuenta como gasto y el total de tus Saldos no cambia.'),
    },
    create: transfer,
    others: [],
    first: {
      create: { to: '/transfers/create', label: t('Registrar tu primera transferencia'), needs: 'transfers' },
      withoutAccount: { to: '/accounts/create', label: t('Crear una cuenta'), note: NEEDS_TWO_ACCOUNTS },
    },
  },
  investments: {
    types: INVESTMENT_TYPES,
    title: t('Transacciones de inversión'),
    intro: t('Tus compras, ventas y dividendos, de la más reciente a la más antigua.'),
    icon: ChartLine,
    loading: t('Cargando tus transacciones de inversión…'),
    noun: t('transacciones de inversión'),
    empty: {
      title: t('Aún no registras compras ni ventas'),
      text: t('Cuando compres o vendas un Activo en tu Cuenta de inversión, aparecerá aquí con su importe y su Cuenta.'),
    },
    create: purchase,
    others: [dividend],
    first: { create: { to: '/investments/transactions/buy', label: t('Registrar tu primera compra') } },
  },
}

export const sameTypes = (first: MovementType[], second: MovementType[]) =>
  first.length === second.length && first.every((type) => second.includes(type))

export const INVESTMENTS = 'investments'
export const investmentChoice = t('Compras, ventas y dividendos')
