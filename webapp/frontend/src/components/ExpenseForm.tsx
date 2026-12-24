import { X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { currentAccount, type Account } from '../accounts/api'
import { useSignedInUser } from '../auth/context'
import { getBudgetMonth } from '../budgets/api'
import { confirmationText, previewText, remainingAfter, remainingNow } from '../budgets/remaining'
import { useBudgetMonth } from '../budgets/useBudgetMonth'
import { categoryById } from '../categories/catalog'
import { createExpense, type Expense } from '../expenses/api'
import type { ExpenseDraft } from '../expenses/form'
import { chooseDefaultAccount } from '../expenses/form'
import { typedAmount } from '../lib/amount'
import { balanceSentence } from '../accounts/presentation'
import { NEEDS_AN_ACCOUNT_FOR_EXPENSE } from '../expenses/presentation'
import { announceMovementsRevision } from '../movements/revision'
import { useExpenseAccounts } from '../expenses/useExpenseAccounts'
import { useExpenseForm } from '../expenses/useExpenseForm'
import { todayInPanama } from '../lib/dates'
import { isMonth, monthOf } from '../lib/months'
import { formatMoney } from '../lib/money'
import { useData } from '../state/context'
import { primaryButtonClassName, secondaryButtonClassName } from './buttons'
import { ExpenseFields } from './expenses/ExpenseFields'
import { NeedsAnAccount } from './record/NeedsAnAccount'
import { FormAlert } from './FormAlert'
import { t } from '../i18n/t'

/**
 * The consequence of the Expense on the Restante of its Category, read from
 * the Budgets of the month of its date. Its room is kept from the start, so the
 * lines below do not move when a Category is chosen or the amount is typed.
 */
function RemainingHint({ categoryId, amount, date }: { categoryId: number | null; amount: string | null; date: string }) {
  const { state } = useBudgetMonth(isMonth(monthOf(date)) ? monthOf(date) : monthOf(todayInPanama()))
  let text = ''
  if (categoryId !== null) {
    const category = categoryById(categoryId).name
    if (amount === null) text = t('Escribe el monto para ver lo que queda en {category}.', { category })
    else if (state.status === 'ready') text = previewText(category, remainingAfter(state.value, categoryId, amount))
  }

  return <p className="mt-3 min-h-[2.8em] text-[0.9rem] leading-snug text-ink-2">{text}</p>
}

/** What the Expense left of its Category's Budget, read after it was saved; empty when it cannot be read. */
async function restanteSentence(expense: Pick<Expense, 'categoryId' | 'date'>): Promise<string> {
  try {
    const month = await getBudgetMonth(monthOf(expense.date))
    return confirmationText(categoryById(expense.categoryId).name, remainingNow(month, expense.categoryId))
  } catch {
    return ''
  }
}

function SheetTitle({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <h2 id="expense-form-title" className="text-[1.25rem] font-semibold tracking-[-0.01em]">
        {t('Registrar gasto')}
      </h2>
      <button
        type="button"
        onClick={onClose}
        aria-label={t('Cerrar')}
        className="-mr-3 grid size-[44px] place-items-center rounded-full text-ink-2 transition-colors duration-150 hover:bg-surface-2 hover:text-ink"
      >
        <X size={20} aria-hidden="true" />
      </button>
    </div>
  )
}

/**
 * Asked by the sheet before a close the person may not have meant: a tap on the backdrop or Escape.
 * Returns true when the form keeps the sheet open to confirm, false when nothing would be lost.
 */
type CloseGuard = () => boolean
type RegisterCloseGuard = (guard: CloseGuard | null) => void

/** Whether the person has typed or chosen anything that closing the sheet would throw away. */
const hasChanges = (draft: ExpenseDraft, initial: ExpenseDraft) =>
  draft.amount.trim() !== '' ||
  draft.description.trim() !== '' ||
  draft.categoryId !== initial.categoryId ||
  draft.accountId !== initial.accountId ||
  draft.date !== initial.date

function QuickForm({
  accounts,
  lastUsed,
  registerCloseGuard,
}: {
  accounts: Account[]
  lastUsed: number | null
  registerCloseGuard: RegisterCloseGuard
}) {
  const { csrfToken } = useSignedInUser()
  const { announce, closeForm } = useData()
  const amountField = useRef<HTMLInputElement>(null)
  const keepEditingButton = useRef<HTMLButtonElement>(null)
  const [confirmingDiscard, setConfirmingDiscard] = useState(false)
  const [initial] = useState<ExpenseDraft>(() => ({
    amount: '',
    categoryId: null,
    accountId: chooseDefaultAccount(accounts, lastUsed),
    date: todayInPanama(),
    description: '',
  }))

  useEffect(() => {
    amountField.current?.focus()
  }, [])

  const { form, draft, change, errors, isSubmitting, submit } = useExpenseForm({
    initial,
    accounts,
    save: (expense) => createExpense(expense, csrfToken),
    onSaved: async (expense) => {
      const [account, consequence] = await Promise.all([currentAccount(expense.accountId), restanteSentence(expense)])
      announce(
        [t('Gasto de {amount} registrado.', { amount: formatMoney(expense.amount) }), consequence, balanceSentence(account)]
          .filter(Boolean)
          .join(' '),
      )
      announceMovementsRevision()
      closeForm()
    },
  })

  const amount = typedAmount(draft.amount)
  const changed = hasChanges(draft, initial)

  useEffect(() => {
    registerCloseGuard(() => {
      if (!changed) return false
      setConfirmingDiscard(true)
      return true
    })
    return () => registerCloseGuard(null)
  }, [registerCloseGuard, changed])

  useEffect(() => {
    if (confirmingDiscard) keepEditingButton.current?.focus()
  }, [confirmingDiscard])

  const keepEditing = () => {
    setConfirmingDiscard(false)
    amountField.current?.focus()
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="px-5 pt-5 sm:px-7 sm:pt-6">
      <div className="space-y-5">
        <SheetTitle onClose={closeForm} />
        {errors.form && <FormAlert>{errors.form.join(' ')}</FormAlert>}
        <ExpenseFields
          idPrefix="quick-expense"
          draft={draft}
          onChange={change}
          errors={errors}
          accounts={accounts}
          amountRef={amountField}
          hint={<RemainingHint categoryId={draft.categoryId} amount={amount} date={draft.date} />}
        />
      </div>
      {/* Stays at the foot of the sheet while the fields scroll, so the action is never below the fold. */}
      <div className="sticky bottom-0 -mx-5 mt-5 border-t border-line bg-surface px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:-mx-7 sm:px-7 sm:pb-5">
        {confirmingDiscard ? (
          // Asked only after a tap on the backdrop or Escape; Cancelar and Cerrar still close at once.
          <div role="group" aria-labelledby="expense-discard-question" className="space-y-3">
            <p id="expense-discard-question" className="text-[0.95rem] font-medium">
              {t('¿Descartar este gasto? Perderás lo que escribiste.')}
            </p>
            <div className="flex gap-3">
              <button ref={keepEditingButton} type="button" onClick={keepEditing} className={`${secondaryButtonClassName} flex-1`}>
                {t('Seguir editando')}
              </button>
              <button type="button" onClick={closeForm} className={`${primaryButtonClassName} flex-1`}>
                {t('Descartar')}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-3">
            <button type="button" onClick={closeForm} className={`${secondaryButtonClassName} flex-1`}>
              {t('Cancelar')}
            </button>
            <button type="submit" disabled={isSubmitting} className={`${primaryButtonClassName} flex-[1.6]`}>
              {isSubmitting ? t('Registrando…') : t('Registrar gasto')}
              {!isSubmitting && amount !== null && draft.categoryId !== null && (
                <span className="sr-only">
                  {' '}
                  {t('de {amount} en {category}', { amount: formatMoney(amount), category: categoryById(draft.categoryId).name })}
                </span>
              )}
            </button>
          </div>
        )}
      </div>
    </form>
  )
}

/** Loads what the form needs: the Accounts that can take an Expense and the last one used. */
function QuickSheetContent({ registerCloseGuard }: { registerCloseGuard: RegisterCloseGuard }) {
  const { closeForm } = useData()
  const { state, retry } = useExpenseAccounts()

  if (state.status === 'ready' && state.value.accounts.length > 0) {
    return <QuickForm accounts={state.value.accounts} lastUsed={state.value.lastUsed} registerCloseGuard={registerCloseGuard} />
  }
  return (
    <div className="space-y-4 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:px-7 sm:pb-7 sm:pt-6">
      <SheetTitle onClose={closeForm} />
      {state.status === 'loading' && (
        <p role="status" className="text-ink-3">
          {t('Cargando tus Cuentas…')}
        </p>
      )}
      {(state.status === 'failed' || state.status === 'gone') && (
        <>
          <FormAlert>{state.message}</FormAlert>
          <button type="button" onClick={retry} className={secondaryButtonClassName}>
            {t('Reintentar')}
          </button>
        </>
      )}
      {state.status === 'ready' && <NeedsAnAccount text={NEEDS_AN_ACCOUNT_FOR_EXPENSE} onLeave={closeForm} />}
    </div>
  )
}

/** Quick expense entry from any screen. Date defaults to today and Account to the last one used. */
export function ExpenseForm() {
  const { isFormOpen, closeForm } = useData()
  const dialog = useRef<HTMLDialogElement>(null)
  const closeGuard = useRef<CloseGuard | null>(null)
  const registerCloseGuard = useCallback<RegisterCloseGuard>((guard) => {
    closeGuard.current = guard
  }, [])
  /** A close the person may not have meant waits for the form to confirm it when something was typed. */
  const requestClose = () => {
    if (!closeGuard.current?.()) closeForm()
  }

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (!isFormOpen) {
      if (element.open) element.close()
      return
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    if (!element.open) element.showModal()
    return () => { document.body.style.overflow = previous }
  }, [isFormOpen])

  return (
    <dialog
      ref={dialog}
      onClose={closeForm}
      onKeyDown={(event) => {
        // Handled here so the browser's own Escape close never discards what was typed.
        if (event.key !== 'Escape' || event.defaultPrevented) return
        event.preventDefault()
        requestClose()
      }}
      onCancel={(event) => {
        // A cancel the key handler did not catch (another close request) is guarded the same way.
        event.preventDefault()
        requestClose()
      }}
      onClick={(event) => {
        if (event.target === dialog.current) requestClose()
      }}
      aria-labelledby="expense-form-title"
      className="sheet overscroll-contain mx-0 mb-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[1.75rem] bg-surface text-ink shadow-float sm:mx-auto sm:mb-auto sm:mt-[10dvh] sm:max-h-[84dvh] sm:w-[30rem] sm:rounded-[1.75rem]"
    >
      {isFormOpen && <QuickSheetContent registerCloseGuard={registerCloseGuard} />}
    </dialog>
  )
}
