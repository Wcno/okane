import type { Account } from '../accounts/api'
import { balanceSentence } from '../accounts/presentation'
import { formatMoney } from '../lib/money'
import { t } from '../i18n/t'

export type RuleChange = 'created' | 'updated' | 'deleted'

const ruleVerbs: Record<RuleChange, string> = {
  created: t('Creaste'),
  updated: t('Guardaste'),
  deleted: t('Eliminaste'),
}

/** "Creaste el pago recurrente Alquiler de $500.00." */
export function ruleNotice(change: RuleChange, title: string, amount: string): string {
  const sentence = t('{verb} el pago recurrente {title} de {amount}.', { verb: ruleVerbs[change], title, amount: formatMoney(amount) })
  return change === 'deleted' ? `${sentence} ${t('Las reservas que ya existen se conservan.')}` : sentence
}

/** "Confirmaste Alquiler: registraste un gasto de $120.00. Saldo de Cuenta: $880.00." */
export function confirmedNotice(
  title: string,
  amount: string,
  account: Pick<Account, 'name' | 'balance'> | undefined,
): string {
  const sentence = t('Confirmaste {title}: registraste un gasto de {amount}.', { title, amount: formatMoney(amount) })
  const balance = balanceSentence(account)
  return balance ? `${sentence} ${balance}` : sentence
}

/** "Cancelaste Alquiler. La reserva de $100.00 quedó libre y no se registró ningún gasto." */
export const cancelledNotice = (title: string, amount: string) =>
  t('Cancelaste {title}. La reserva de {amount} quedó libre y no se registró ningún gasto.', { title, amount: formatMoney(amount) })

/** "Cancelaste 13 reservas de Alquiler. Su dinero quedó libre y no se registró ningún gasto." */
export const cancelledPendingNotice = (title: string, count: number) =>
  count === 1
    ? t('Cancelaste 1 reserva de {title}. Su dinero quedó libre y no se registró ningún gasto.', { title })
    : t('Cancelaste {count} reservas de {title}. Su dinero quedó libre y no se registró ningún gasto.', { count, title })
