import type { LucideIcon } from 'lucide-react'
import { findSource } from '../../incomeSources/catalog'
import { sourceIcon } from '../../incomeSources/icons'

/** A chip in the green of what comes in (DESIGN.md, Ficha de Categoría). */
function GoodChip({ icon: Icon, size }: { icon: LucideIcon; size: 36 | 40 }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-xl bg-good/10 text-good ${
        size === 36 ? 'size-8 sm:size-[36px]' : 'size-10'
      }`}
    >
      <Icon size={size === 36 ? 18 : 19} aria-hidden="true" />
    </span>
  )
}

/** The icon chip of an Income Source; the name always sits beside it. Without a Source it is the Income's own chip. */
export function IncomeSourceChip({
  sourceKey,
  unassigned = false,
  size = 40,
}: {
  sourceKey: string | null | undefined
  unassigned?: boolean
  size?: 36 | 40
}) {
  return <GoodChip icon={sourceIcon(sourceKey, unassigned)} size={size} />
}

/** The chip of an Income, by the Source it names; one without a Source shows the Income arrow. */
export function IncomeChipOf({ sourceId, size = 40 }: { sourceId: number | null; size?: 36 | 40 }) {
  const source = findSource(sourceId)
  return <IncomeSourceChip sourceKey={source?.key} unassigned={source === undefined} size={size} />
}
