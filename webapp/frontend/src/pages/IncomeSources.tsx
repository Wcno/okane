import { HandCoins } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { MonthSwitcher } from '../components/budgets/MonthSwitcher'
import { IncomeSourceChip } from '../components/incomeSources/IncomeSourceChip'
import { Money } from '../components/Money'
import { RecordRow } from '../components/screen/RecordRow'
import { EmptyState, NoticeBanner, Pending, ScreenHeader, cardClassName } from '../components/screen/Screen'
import { listIncomeSources, type IncomeSource, type IncomeSourceMonth } from '../incomeSources/api'
import { UNASSIGNED_NAME } from '../incomeSources/catalog'
import { archivedWithIncome, groupIncomeSources, incomeSourcesOf } from '../incomeSources/presentation'
import { lastDayOfMonth, todayInPanama } from '../lib/dates'
import { isMonth, monthName, monthOf } from '../lib/months'
import { useScreenNotice } from '../lib/notice'
import { useLoaded } from '../lib/useLoaded'
import { t } from '../i18n/t'

const createAction = { to: '/income-sources/create', label: t('Nueva Fuente'), shortLabel: t('Nueva') }

/** The Incomes of the month without an Income Source, in the Movements view. */
const unassignedOf = (month: string) =>
  `/movements?type=income&source=none&from=${month}-01&to=${lastDayOfMonth(month)}`

function Total({ total, month }: { total: string; month: string }) {
  return (
    <section aria-label={t('Total del mes')} className="rounded-card border border-primary/15 bg-summary p-4 shadow-card sm:p-6">
      <p className="text-[0.95rem] font-medium text-ink-2">{t('Recibido en {month}', { month: monthName(month) })}</p>
      <p className="mt-0.5 wrap-anywhere text-[1.5rem] font-semibold tabular-nums sm:text-[1.9rem]">
        <Money amount={total} signed />
      </p>
    </section>
  )
}

function SourceRow({ source, editable }: { source: IncomeSource; editable: boolean }) {
  return (
    <RecordRow
      to={editable ? `/income-sources/${source.id}/edit` : undefined}
      action={t('Editar Fuente de ingreso')}
      icon={<IncomeSourceChip sourceKey={source.key} />}
      title={source.name}
      amount={source.monthTotal}
      signed
    />
  )
}

function Month({ page }: { page: IncomeSourceMonth }) {
  const { active, archived } = groupIncomeSources(page.sources)
  const archivedShown = archivedWithIncome(archived)
  return (
    <div className="max-w-[44rem] space-y-4 lg:space-y-5">
      <Total total={page.total} month={page.month} />
      <section aria-labelledby="sources-title" className={cardClassName}>
        <h2 id="sources-title" className="text-[1.08rem] font-semibold tracking-[-0.01em]">
          {t('Recibido por Fuente')}
        </h2>
        <ul className="mt-3 divide-y divide-line">
          {active.map((source) => (
            <SourceRow key={source.id} source={source} editable />
          ))}
          <RecordRow
            to={Number(page.unassignedTotal) === 0 ? undefined : unassignedOf(page.month)}
            action={t('Ver los ingresos sin fuente')}
            icon={<IncomeSourceChip sourceKey={null} unassigned />}
            title={UNASSIGNED_NAME}
            details={t('Ingresos que no tienen una Fuente')}
            amount={page.unassignedTotal}
            signed
          />
        </ul>
      </section>
      {archivedShown.length > 0 && (
        <section aria-labelledby="archived-title" className={cardClassName}>
          <h2 id="archived-title" className="text-[1.08rem] font-semibold tracking-[-0.01em]">
            {t('Archivadas')}
          </h2>
          <p className="mt-1 text-[0.9rem] text-ink-3">{t('No se ofrecen para Ingresos nuevos; los pasados las siguen mostrando.')}</p>
          <ul className="mt-3 divide-y divide-line">
            {archivedShown.map((source) => (
              <SourceRow key={source.id} source={source} editable={false} />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

/** What entered each month by Income Source, the Incomes without one and the month's total. */
export function IncomeSources() {
  const [params] = useSearchParams()
  const currentMonth = monthOf(todayInPanama())
  const asked = params.get('month') ?? ''
  const month = isMonth(asked) ? asked : currentMonth
  const { state, retry } = useLoaded(() => listIncomeSources(month), { scope: month })
  const notice = useScreenNotice()?.notice ?? null
  const page = state.status === 'ready' ? state.value : null
  const isEmpty = page !== null && page.sources.length === 0 && Number(page.total) === 0

  return (
    <>
      <ScreenHeader
        title={t('Fuentes de ingreso')}
        intro={t('De dónde viene tu dinero: cuánto recibiste en el mes por cada Fuente.')}
        action={page !== null && !isEmpty ? createAction : undefined}
      />
      <MonthSwitcher month={month} currentMonth={currentMonth} label={t('Mes de las Fuentes de ingreso')} hrefOf={incomeSourcesOf} />

      <NoticeBanner notice={notice} className="max-w-[44rem]" />

      {state.status !== 'ready' ? (
        <Pending state={state} retry={retry} loading={t('Cargando tus Fuentes de ingreso…')} />
      ) : isEmpty ? (
        <EmptyState
          icon={HandCoins}
          title={t('No tienes Fuentes de ingreso')}
          text={t('Crea las que necesites, como tu salario o un trabajo extra, para saber de dónde viene tu dinero.')}
          action={{ to: createAction.to, label: t('Crear una Fuente') }}
        />
      ) : (
        <Month page={state.value} />
      )}
    </>
  )
}
