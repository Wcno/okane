import {
  Calculator,
  ChartLine,
  ChartPie,
  Coins,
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
  /** Other routes of the same screen, which keep this destination highlighted. */
  alsoActiveOn?: string[]
}

export interface NavigationGroup {
  title: string | null
  destinations: Destination[]
}

export const dashboard: Destination = { path: '/dashboard', name: 'Panel', icon: House }
const movements: Destination = { path: '/movements', name: 'Movimientos', icon: List }
const budgets: Destination = { path: '/budgets', name: 'Presupuestos', icon: PiggyBank }

// Routes follow docs/matrices.md.
export const navigationGroups: NavigationGroup[] = [
  { title: null, destinations: [dashboard, movements] },
  {
    title: 'Planificación',
    destinations: [
      budgets,
      { path: '/categories', name: 'Categorías', icon: Tags },
      { path: '/recurring-payments', name: 'Pagos recurrentes', icon: Repeat },
      { path: '/savings/projection', name: 'Proyección', icon: Calculator, alsoActiveOn: ['/investments/projection'] },
    ],
  },
  {
    title: 'Patrimonio',
    destinations: [
      { path: '/accounts', name: 'Cuentas', icon: Wallet },
      { path: '/investments/dashboard', name: 'Inversiones', icon: ChartLine },
      { path: '/investments/positions', name: 'Posiciones', icon: ChartPie },
      { path: '/investments/crypto', name: 'Criptomonedas', icon: Coins },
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
export const standaloneDestinations: Destination[] = [dashboard, movements]

/** Collapsible sections of the desktop sidebar, in display order. */
export const sectionGroups: NavigationGroup[] = [
  {
    title: 'Planificación',
    destinations: [
      budgets,
      { path: '/categories', name: 'Categorías', icon: Tags },
      { path: '/recurring-payments', name: 'Pagos recurrentes', icon: Repeat },
      { path: '/savings/projection', name: 'Proyección', icon: Calculator, alsoActiveOn: ['/investments/projection'] },
    ],
  },
  {
    title: 'Patrimonio',
    destinations: [
      { path: '/accounts', name: 'Cuentas', icon: Wallet },
      { path: '/investments/dashboard', name: 'Inversiones', icon: ChartLine },
      { path: '/investments/positions', name: 'Posiciones', icon: ChartPie },
      { path: '/investments/crypto', name: 'Criptomonedas', icon: Coins },
    ],
  },
]

export const allDestinations =navigationGroups.flatMap((group) => group.destinations)

/** Destinations that fit in the mobile bottom bar; the rest appear under the Spanish More label. */
export const bottomBarDestinations = { left: [dashboard, movements], right: [budgets] }

/**
 * The routes that render the quick-register button of the AppShell: Panel and Movimientos,
 * including Gastos, the Movimientos view filtered to Expenses, which has no other way to register one.
 */
export const canQuickRegister = (pathname: string) =>
  pathname === dashboard.path || pathname === movements.path || pathname === '/expenses'
