import type { Account } from '../accounts/api'
import { useSignedInUser } from '../auth/context'
import { OneTransactionScreen } from '../components/investments/OneTransactionScreen'
import { TradeChip } from '../components/investments/TradeChip'
import { ConfirmCard, RecordSummary } from '../components/screen/ConfirmCard'
import { ScreenHeader } from '../components/screen/Screen'
import { deleteTrade, type Transaction } from '../investments/api'
import { cashMoved, describeTransaction, nouns, transactionsBack } from '../investments/presentation'
import { useAfterTradeChange } from '../investments/useAfterTradeChange'
import { formatMoney } from '../lib/money'
import { t } from '../i18n/t'

function Confirmation({ transaction, accounts }: { transaction: Transaction; accounts: Account[] }) {
  const { csrfToken } = useSignedInUser()
  const afterChange = useAfterTradeChange()
  const account = accounts.find((candidate) => candidate.id === transaction.accountId)
  const { title, details } = describeTransaction(transaction, account?.name, { withDate: true })
  const kindNoun = nouns[transaction.type]
  // Deleting a purchase gives its cash back to the Account; deleting a sale or a Dividend takes the cash it returned.
  const moved = { account: account?.name ?? '', amount: formatMoney(cashMoved(transaction)) }
  const consequence =
    transaction.type === 'buy'
      ? t('El Saldo de {account} subirá {amount}.', moved)
      : t('El Saldo de {account} bajará {amount}.', moved)

  return (
    <>
      <ScreenHeader title={t('Eliminar {kindNoun}', { kindNoun })} back={transactionsBack} />
      <ConfirmCard
        summary={
          <RecordSummary
            icon={<TradeChip kind={transaction.type} />}
            title={title}
            details={details}
            amount={cashMoved(transaction)}
          />
        }
        message={
          <>
            {transaction.type === 'dividend'
              ? t('Se borrará por completo y no podrás recuperarlo.')
              : t('Se borrará por completo y no podrás recuperarla.')}{' '}
            {transaction.type === 'dividend' ? t('Tus Posiciones no cambian.') : t('Tus Posiciones se recalcularán sin ella.')}
            {account && ` ${consequence}`}
          </>
        }
        cancel={{ to: transactionsBack.to, label: t('Cancelar') }}
        confirm={{
          label: t('Eliminar {kindNoun}', { kindNoun }),
          busyLabel: t('Eliminando…'),
          run: () => deleteTrade(transaction.id, csrfToken),
          onSaved: () => afterChange('deleted', transaction, transaction.asset),
          failure: t('No pudimos eliminar la transacción de inversión. Inténtalo de nuevo.'),
        }}
      />
    </>
  )
}

/** Deletes a purchase or a sale on its own screen, saying what happens to the Balance first. */
export function TransactionDelete() {
  return (
    <OneTransactionScreen title={t('Eliminar transacción')}>
      {(transaction, accounts) => <Confirmation transaction={transaction} accounts={accounts} />}
    </OneTransactionScreen>
  )
}
