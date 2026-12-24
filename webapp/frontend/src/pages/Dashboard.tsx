import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AccountsCard } from '../components/dashboard/AccountsCard'
import { AvailableCard } from '../components/dashboard/AvailableCard'
import { BudgetRemainingCard } from '../components/dashboard/BudgetRemainingCard'
import { NetWorthCard } from '../components/dashboard/NetWorthCard'
import { UpcomingPaymentsCard } from '../components/dashboard/UpcomingPaymentsCard'
import { Pending, ScreenHeader } from '../components/screen/Screen'
import type { Dashboard as DashboardFigures } from '../dashboard/api'
import { daysLeftText } from '../dashboard/presentation'
import { useDashboard } from '../dashboard/useDashboard'
import { monthName } from '../lib/months'
import bay from '../panama-bay.webp'
import { INITIAL_PREFERENCES, type DashboardSection } from '../preferences/api'
import { usePreferences } from '../preferences/usePreferences'
import { t } from '../i18n/t'

function FirstAccount() {
  return (
    <section
      data-first-account=""
      className="grid overflow-hidden rounded-card border border-line bg-surface shadow-card sm:grid-cols-[3fr_2fr]"
    >
      <div className="p-6 lg:p-10">
        <h2 className="max-w-[24ch] text-[1.65rem] font-semibold leading-tight tracking-[-0.025em] lg:text-[2rem]">
          {t('Empieza creando tu primera Cuenta')}
        </h2>
        <p className="mt-3 max-w-[46ch] text-ink-2">
          {t('Elige dónde guardas el dinero que usas a diario, como tu cuenta corriente o tu billetera. Okane usa el Saldo de tus Cuentas de gastos para calcular cuánto puedes gastar hasta fin de mes.')}
        </p>
        <Link
          to="/accounts/create"
          state={{ fromDashboard: true }}
          className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 font-semibold text-on-primary transition-transform hover:-translate-y-px active:scale-[0.98]"
        >
          {t('Crear tu primera Cuenta')}
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <p className="mt-3 text-[0.9rem] text-ink-3">
          {t('Solo necesitas el nombre y el Saldo. No tienes que conectar tu banco.')}
        </p>
      </div>
      <div className="bay relative aspect-[2.25] sm:aspect-auto">
        <img
          alt=""
          src={bay}
          className="absolute inset-0 size-full object-cover object-[center_87%] sm:object-bottom"
        />
      </div>
    </section>
  )
}

function Figures({ dashboard, visible }: { dashboard: DashboardFigures; visible: DashboardSection[] }) {
  const cards: Record<DashboardSection, ReactNode> = {
    available: <AvailableCard dashboard={dashboard} />,
    budgets: <BudgetRemainingCard budgets={dashboard.budgets} />,
    net_worth: <NetWorthCard dashboard={dashboard} />,
    upcoming: <UpcomingPaymentsCard overdue={dashboard.overdue} upcoming={dashboard.upcoming} />,
    accounts: <AccountsCard accounts={dashboard.accounts} />,
  }
  const order: DashboardSection[] = ['available', 'net_worth', 'budgets', 'upcoming', 'accounts']
  const sections = order.filter((section) => visible.includes(section))
  // A single column on phones keeps the two headline figures together.
  const column = (parity: number) =>
    sections.map((section, index) =>
      index % 2 === parity ? (
        <div key={section} style={{ order: index }}>
          {cards[section]}
        </div>
      ) : null,
    )

  return (
    <div className="flex flex-col gap-4 max-lg:[reading-flow:flex-visual] lg:grid lg:grid-cols-12 lg:items-start lg:gap-5">
      <div className="contents lg:col-span-7 lg:flex lg:min-w-0 lg:flex-col lg:gap-5">{column(0)}</div>
      <div className="contents lg:col-span-5 lg:flex lg:min-w-0 lg:flex-col lg:gap-5">{column(1)}</div>
    </div>
  )
}

/** Home screen: the two product answers and their supporting information, all computed by api-service. */
export function Dashboard() {
  const { state, retry } = useDashboard()
  const preferences = usePreferences()
  const ready = state.status === 'ready' ? state.value : null
  // The sections are a preference: when it cannot be read the Panel shows everything.
  const visible =
    preferences.state.status === 'ready' ? preferences.state.value.visibleSections : INITIAL_PREFERENCES.visibleSections
  const preferencesPending = preferences.state.status === 'loading'

  return (
    <>
      <ScreenHeader
        title={ready ? monthName(ready.month) : t('Panel')}
        intro={ready && ready.accounts.length > 0 ? daysLeftText(ready.daysLeft) : undefined}
      />
      {state.status !== 'ready' ? (
        <Pending state={state} retry={retry} loading={t('Cargando tu Panel…')} />
      ) : preferencesPending ? (
        <Pending state={{ status: 'loading' }} retry={retry} loading={t('Cargando tu Panel…')} />
      ) : state.value.accounts.length === 0 ? (
        <FirstAccount />
      ) : (
        <Figures dashboard={state.value} visible={visible} />
      )}
    </>
  )
}
