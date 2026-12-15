import { ArrowLeftRight } from 'lucide-react'

/** The icon tile of a Transfer: paired arrows distinguish it from an Income or Expense. */
export function TransferChip() {
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-selected text-primary">
      <ArrowLeftRight size={19} aria-hidden="true" />
    </span>
  )
}
