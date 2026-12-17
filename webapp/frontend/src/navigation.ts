import {
  Calculator,
  ChartLine,
  BriefcaseBusiness,
  Coins,
  HandCoins,
  House,
  KeyRound,
  Plug,
  List,
  SlidersHorizontal,
  PiggyBank,
  Repeat,
  UserX,
  Tags,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export interface Destination {
  path: string
  name: string
  icon: LucideIcon
  iconClassName?: string
  /** Other routes of the same screen, which keep this destination highlighted. */
  alsoActiveOn?: string[]
}

export interface NavigationGroup {
  title: string | null
  destinations: Destination[]
}

export const dashboard: Destination = { path: '/dashboard', name: 'Panel', icon: House }
const movements: Destination = {
  path: '/movements',
  name: 'Movimientos',
  icon: List,
  alsoActiveOn: ['/expenses', '/incomes', '/transfers', '/investments/transactions'],
}
const budgets: Destination = {
  path: '/budgets',
  name: 'Presupuestos',
  icon: PiggyBank,
  iconClassName: 'text-budget-icon',
}

// Routes follow docs/matrices.md.
export const navigationGroups: NavigationGroup[] = [
  { title: null, destinations: [dashboard, movements] },
  {
    title: 'Planificación',
    destinations: [
      budgets,
      { path: '/categories', name: 'Categorías', icon: Tags },
      { path: '/income-sources', name: 'Fuentes de ingreso', icon: HandCoins },
      { path: '/recurring-payments', name: 'Pagos recurrentes', icon: Repeat },
      { path: '/savings/projection', name: 'Proyección', icon: Calculator, alsoActiveOn: ['/investments/projection'] },
    ],
  },
  {
    title: 'Patrimonio',
    destinations: [
      { path: '/accounts', name: 'Cuentas', icon: Wallet, iconClassName: 'text-wallet-icon' },
      {
        path: '/investments/dashboard',
        name: 'Inversiones',
        icon: BriefcaseBusiness,
        iconClassName: 'text-investment-icon',
        alsoActiveOn: ['/investments/performance', '/investments/summary'],
      },
      {
        path: '/investments/securities',
        name: 'Bolsa de valores',
        icon: ChartLine,
        iconClassName: 'text-investment-icon',
        alsoActiveOn: ['/investments/assets'],
      },
      { path: '/investments/crypto', name: 'Criptomonedas', icon: Coins, iconClassName: 'text-crypto-icon' },
    ],
  },
]

/** Reached from the User's own block of the sidebar and of Menú, not from the sections. */
export const changePassword: Destination = { path: '/profile/change-password', name: 'Cambiar contraseña', icon: KeyRound }

export const integrations: Destination = { path: '/settings/integrations', name: 'Integraciones', icon: Plug }

export const userDeletion: Destination = { path: '/profile/delete', name: 'Eliminar usuario', icon: UserX }

export const preferences: Destination = { path: '/settings', name: 'Preferencias', icon: SlidersHorizontal }

/** The profile links shown in the sidebar and in Menú, in display order. */
export const profileDestinations: Destination[] = [preferences, integrations, changePassword, userDeletion]

/** Destinations rendered as top-level sidebar links, above the collapsible sections. */
export const standaloneDestinations = navigationGroups[0].destinations

/** Collapsible groups use the same routes and icons as the mobile menu. */
export const sectionGroups = navigationGroups.slice(1)
export const allDestinations = navigationGroups.flatMap((group) => group.destinations)

/** Destinations that fit in the mobile bottom bar; the rest appear under the Spanish More label. */
export const bottomBarDestinations = { left: [dashboard, movements], right: [budgets] }

/**
 * The routes that render the quick-register button of the AppShell: Panel and Movimientos,
 * including Gastos, the Movimientos view filtered to Expenses, which has no other way to register one.
 */
export const canQuickRegister = (pathname: string) =>
  pathname === dashboard.path || pathname === movements.path || pathname === '/expenses'
