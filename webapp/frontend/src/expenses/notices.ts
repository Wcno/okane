import type { Account } from '../accounts/api'
import { balanceSentence } from '../accounts/presentation'
import { categoryById } from '../categories/catalog'
import { formatMoney } from '../lib/money'
import { changeVerbs, type RecordChange } from '../lib/recordChange'
import type { Expense } from './api'
import { t } from '../i18n/t'

/** "Registraste un gasto de $12.50 en Alimentación. Saldo de ..." */
export function savedNotice(
  change: RecordChange,
  expense: Pick<Expense, 'amount' | 'categoryId'>,
  account: Pick<Account, 'name' | 'balance'> | undefined,
): string {
  const sentence = t('{verb} un gasto de {amount} en {category}.', { verb: changeVerbs[change], amount: formatMoney(expense.amount), category: categoryById(expense.categoryId).name })
  const balance = balanceSentence(account)
  return balance ? `${sentence} ${balance}` : sentence
}
