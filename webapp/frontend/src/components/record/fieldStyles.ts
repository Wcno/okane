export const fieldClassName =
  'h-[44px] w-full rounded-xl border bg-surface px-3.5 text-[16px] text-ink sm:text-[1rem] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20'

export const borderClassName = (invalid: boolean) =>
  invalid ? 'border-critical' : 'border-line-strong hover:border-ink-3 focus-visible:border-primary'
