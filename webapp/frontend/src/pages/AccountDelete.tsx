import { deleteAccount, type Account } from '../accounts/api'
import { accountsBack, accountTypeLabels } from '../accounts/presentation'
import { useSignedInUser } from '../auth/context'
import { AccountIcon } from '../components/accounts/AccountIcon'
import { OneAccountScreen } from '../components/accounts/OneAccountScreen'
import { ConfirmCard, RecordSummary } from '../components/screen/ConfirmCard'
import { ScreenHeader } from '../components/screen/Screen'
import { formatMoney } from '../lib/money'
import { useNavigateWithNotice, type ScreenNotice } from '../lib/notice'
import { t } from '../i18n/t'

function Confirmation({ account }: { account: Account }) {
  const { csrfToken } = useSignedInUser()
  const navigate = useNavigateWithNotice()

  const isArchived = account.archivedAt !== null
  // An Account with records is archived instead: deleting it would rewrite history.
  const willArchive = account.hasRecords
  const title = isArchived ? t('Esta Cuenta ya está archivada') : willArchive ? t('Archivar cuenta') : t('Eliminar cuenta')

  return (
    <>
      <ScreenHeader title={title} back={accountsBack} />
      <ConfirmCard
        summary={
          <RecordSummary
            icon={<AccountIcon account={account} />}
            title={account.name}
            details={accountTypeLabels[account.type]}
            amount={account.balance}
          />
        }
        message={
          isArchived
            ? t('Ya no se ofrece para registrar nada nuevo. Su Saldo y su historial se conservan en tus totales.')
            : willArchive
              ? t('Esta Cuenta tiene movimientos, así que no se borra: se archiva. Dejará de ofrecerse para registrar algo nuevo, y su Saldo de {balance} y su historial seguirán contando en tus totales.', { balance: formatMoney(account.balance) })
              : t('Esta Cuenta no tiene movimientos. Se borrará por completo y no podrás recuperarla.')
        }
        cancel={{ to: '/accounts', label: isArchived ? t('Volver a Cuentas') : t('Cancelar') }}
        confirm={
          isArchived
            ? undefined
            : {
                label: willArchive ? t('Archivar cuenta') : t('Eliminar cuenta'),
                busyLabel: willArchive ? t('Archivando…') : t('Eliminando…'),
                run: () => deleteAccount(account.id, csrfToken),
                onSaved: (removal) => {
                  const state: ScreenNotice = {
                    notice:
                      removal.result === 'deleted'
                        ? t('Eliminaste {account}.', { account: account.name })
                        : t('Archivaste {account}. Su Saldo de {balance} sigue en tus totales.', { account: account.name, balance: formatMoney(removal.account.balance) }),
                  }
                  navigate('/accounts', { state })
                },
                failure: t('No pudimos completar el cambio. Inténtalo de nuevo.'),
              }
        }
      />
    </>
  )
}

/** Delete account: removes one without records, archives one that has them. */
export function AccountDelete() {
  return <OneAccountScreen title={t('Eliminar cuenta')}>{(account) => <Confirmation account={account} />}</OneAccountScreen>
}
