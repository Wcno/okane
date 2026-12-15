import { ChartLine, CreditCard, PiggyBank, Wallet } from 'lucide-react'
import type { Account } from '../../accounts/api'

const tones = {
  spending: 'bg-wallet-icon/10 text-wallet-icon',
  savings: 'bg-good/10 text-good',
  investment: 'bg-series/12 text-series',
}
export function AccountIcon({ account }: { account: Pick<Account, 'type' | 'balance'> }) {
  const Icon =
    account.type === 'savings'
      ? PiggyBank
      : account.type === 'investment'
        ? ChartLine
        : // A credit card is a spending Account with a negative Balance.
          account.balance.startsWith('-')
          ? CreditCard
          : Wallet
  return (
    <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tones[account.type]}`}>
      <Icon size={19} aria-hidden="true" />
    </span>
  )
}
