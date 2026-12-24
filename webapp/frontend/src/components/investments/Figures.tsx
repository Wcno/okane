import { Minus, TrendingDown, TrendingUp } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Return } from '../../investments/portfolio'
import { formatPercent, trendOf } from '../../investments/presentation'
import { formatMoney, moneyColor } from '../../lib/money'
import { t } from '../../i18n/t'

const trendStyle = {
  gain: { icon: TrendingUp, word: t('Ganancia') },
  loss: { icon: TrendingDown, word: t('Pérdida') },
  flat: { icon: Minus, word: t('Sin cambio') },
} as const

/** A Return in money and percent; its tone comes with an icon and a word, never alone. */
export function ReturnLine({ value, suffix }: { value: Return; suffix?: string }) {
  const trend = trendStyle[trendOf(value.amount)]
  const Icon = trend.icon
  return (
    <p className={`inline-flex flex-wrap items-center gap-x-1.5 text-[0.95rem] font-semibold ${moneyColor(value.amount, 'text-ink-2')}`}>
      <Icon size={17} aria-hidden="true" />
      <span className="sr-only">{trend.word}: </span>
      <span className="tabular-nums">{formatMoney(value.amount, { sign: true })}</span>
      <span className="tabular-nums">({formatPercent(value.percent)})</span>
      {suffix && <span className="font-medium text-ink-2">{suffix}</span>}
    </p>
  )
}

/** One labelled figure on the sunken surface inside a card. */
export function Figure({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-surface/70 px-4 py-3">
      <dt className="text-[0.9rem] text-ink-2">{label}</dt>
      <dd className="mt-0.5 wrap-anywhere text-[1.15rem] font-semibold tabular-nums">{children}</dd>
      {hint && <dd className="mt-0.5 text-[0.82rem] leading-snug text-ink-3">{hint}</dd>}
    </div>
  )
}
