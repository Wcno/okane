import type { Budget } from '../../budgets/api'
import { describeBudget } from '../../budgets/presentation'
import { percentOf } from '../../dashboard/presentation'
import { sumAmounts } from '../../lib/decimal'
import { CategoryChip } from '../expenses/CategoryChip'
import { RecordRow } from '../screen/RecordRow'
import { t } from '../../i18n/t'

/** The amounts and any overrun are spelled out beside the meter. */
function BudgetMeter({ budget }: { budget: Budget }) {
  const total = budget.exceeded ? sumAmounts([budget.spent, budget.committed]) : budget.amount
  const spent = percentOf(budget.spent, total)
  const committed = percentOf(budget.committed, total)

  return (
    <span aria-hidden="true" className="relative mt-2 block h-2 overflow-hidden rounded-full bg-ink/10">
      <span className="absolute inset-y-0 left-0 bg-reserved transition-[width] duration-300" style={{ width: `${spent + committed}%` }} />
      <span className="absolute inset-y-0 left-0 bg-primary transition-[width] duration-300" style={{ width: `${spent}%` }} />
      {budget.exceeded && (
        <span
          className="absolute inset-y-0 right-0 border-l-2 border-surface bg-critical"
          style={{ width: `${100 - percentOf(budget.amount, total)}%` }}
        />
      )}
    </span>
  )
}

export function BudgetRow({ budget }: { budget: Budget }) {
  const { title, details } = describeBudget(budget)
  return (
    <RecordRow
      to={`/budgets/${budget.id}/edit`}
      action={t('Editar Presupuesto')}
      icon={<CategoryChip categoryId={budget.categoryId} />}
      title={title}
      details={details}
      meter={<BudgetMeter budget={budget} />}
      amount={budget.remaining}
      colorAmount
    />
  )
}
