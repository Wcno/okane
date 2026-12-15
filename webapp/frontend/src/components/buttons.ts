/** The 48px pill of a form's main action (DESIGN.md, Buttons). */
const submitButton = 'inline-flex h-12 w-full items-center justify-center rounded-full text-[1rem] font-semibold transition-transform duration-150 hover:-translate-y-px active:scale-[0.98] disabled:translate-y-0 disabled:opacity-70'
export const primaryButtonClassName = `${submitButton} bg-primary text-on-primary`
export const destructiveButtonClassName = `${submitButton} bg-critical text-surface`

/** The 48px outlined pill that sits beside a form's main action. */
export const secondaryButtonClassName =
  'inline-flex h-12 w-full items-center justify-center rounded-full border border-line-strong text-[1rem] font-semibold text-ink transition-colors duration-150 hover:border-primary hover:bg-selected'

/** The outlined pill for an action inside a card or a header: 44px on a phone, where a thumb taps it, 40px beside a pointer. */
export const smallSecondaryButtonClassName =
  'inline-flex h-[44px] items-center gap-2 rounded-full border border-primary/40 bg-surface px-4 lg:h-10 text-[0.95rem] font-semibold text-primary transition-colors duration-150 hover:border-primary hover:bg-selected'
