import { Archive, Plus, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Account } from '../accounts/api'
import { accountTypeLabels, accountTypes, formatRate } from '../accounts/presentation'
import { useAccounts } from '../accounts/useAccounts'
import { AccountIcon } from '../components/accounts/AccountIcon'
import { BigFigure } from '../components/dashboard/BigFigure'
import { Money } from '../components/Money'
import { RecordRow } from '../components/screen/RecordRow'
import { EmptyState, NoticeBanner, Pending, ScreenHeader, cardClassName } from '../components/screen/Screen'
import { smallSecondaryButtonClassName } from '../components/buttons'
import { formatDay } from '../lib/dates'
import { sumAmounts } from '../lib/decimal'
import { useScreenNotice } from '../lib/notice'
import { t } from '../i18n/t'

function Row({ account }: { account: Account }) {
  const details = [t('Desde {openingDate}', { openingDate: formatDay(account.openingDate) })]
  if (account.annualInterestRate !== null) details.push(t('Tasa anual {annualInterestRate}', { annualInterestRate: formatRate(account.annualInterestRate) }))
  if (account.archivedAt !== null) details.unshift(accountTypeLabels[account.type])

  return (
    <RecordRow
      to={`/accounts/${account.id}/edit`}
      action={t('Editar cuenta')}
      icon={<AccountIcon account={account} />}
      title={account.name}
      details={details.join(' · ')}
      amount={account.balance}
      colorAmount
    />
  )
}

function Group({ id, title, note, accounts }: { id: string; title: string; note?: string; accounts: Account[] }) {
  return (
    <section aria-labelledby={`${id}-title`} className={cardClassName}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={`${id}-title`} className="text-[1.08rem] font-semibold tracking-[-0.01em]">
          {title}
        </h2>
        <div className="shrink-0 text-[0.95rem] font-semibold tabular-nums text-ink-2">
          <Money amount={sumAmounts(accounts.map((account) => account.balance))} />
        </div>
      </div>
      {note && <p className="mt-1 max-w-[60ch] text-[0.87rem] text-ink-3">{note}</p>}
      <ul className="mt-3 divide-y divide-line">
        {accounts.map((account) => (
          <Row key={account.id} account={account} />
        ))}
      </ul>
    </section>
  )
}

function Total({ accounts }: { accounts: Account[] }) {
  const total = sumAmounts(accounts.map((account) => account.balance))
  const archived = accounts.filter((account) => account.archivedAt !== null).length

  return (
    <section aria-labelledby="accounts-total-title" className="rounded-card border border-primary/15 bg-summary p-5 shadow-card lg:p-6">
      <h2 id="accounts-total-title" className="text-[1.08rem] font-semibold tracking-[-0.01em]">
        {t('Saldo total')}
      </h2>
      <BigFigure amount={total} />
      <p className="mt-3.5 max-w-[52ch] text-ink-2">
        {accounts.length === 1 ? t('Es el Saldo de tu única Cuenta.') : t('Es la suma de tus {count} Cuentas.', { count: accounts.length })}{' '}
        {archived > 0 && `${t('Incluye las archivadas.')} `}
        {t('Cada Saldo sale de su Saldo inicial y de lo que registras; no se escribe a mano.')}
      </p>
      <Link to="/accounts/create" className={`${smallSecondaryButtonClassName} mt-5`}>
        <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
        {t('Crear cuenta')}
      </Link>
    </section>
  )
}

/** The User's Accounts with their derived Balances, grouped by type. */
export function Accounts() {
  const { state, retry } = useAccounts()
  const notice = useScreenNotice()?.notice ?? null

  return (
    <>
      <ScreenHeader title={t('Cuentas')} />

      <NoticeBanner notice={notice} />

      {state.status !== 'ready' ? (
        <Pending state={state} retry={retry} loading={t('Cargando tus Cuentas…')} />
      ) : state.value.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title={t('Aún no tienes Cuentas')}
          text={t('Empieza por la Cuenta que más usas: tu cuenta del banco, tu efectivo o tu tarjeta de crédito. Le pones un nombre, el dinero que tiene hoy y desde cuándo quieres llevar su registro.')}
          action={{ to: '/accounts/create', label: t('Crear tu primera cuenta') }}
        />
      ) : (
        <AccountGroups accounts={state.value} />
      )}
    </>
  )
}

function AccountGroups({ accounts }: { accounts: Account[] }) {
  const active = accounts.filter((account) => account.archivedAt === null)
  const archived = accounts.filter((account) => account.archivedAt !== null)

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-5">
      <div className="min-w-0 lg:col-span-5">
        <Total accounts={accounts} />
      </div>
      <div className="min-w-0 space-y-4 lg:col-span-7 lg:space-y-5">
        {accountTypes.map((type) => {
          const ofType = active.filter((account) => account.type === type)
          return (
            ofType.length > 0 && (
              <Group key={type} id={`accounts-${type}`} title={accountTypeLabels[type]} accounts={ofType} />
            )
          )
        })}
        {archived.length > 0 && (
          <Group
            id="accounts-archived"
            title={t('Archivadas')}
            note={t('Ya no se ofrecen para registrar nada nuevo. Su Saldo y su historial se conservan.')}
            accounts={archived}
          />
        )}
        {active.length === 0 && (
          <p className="flex items-start gap-2.5 px-1 text-[0.95rem] text-ink-2">
            <Archive size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            {t('Todas tus Cuentas están archivadas. Crea una para registrar algo nuevo.')}
          </p>
        )}
      </div>
    </div>
  )
}
