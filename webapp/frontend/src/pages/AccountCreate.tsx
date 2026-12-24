import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { createAccount, type AccountField, type AccountType } from '../accounts/api'
import { NAME_MAX_LENGTH, validateNewAccount } from '../accounts/form'
import { accountsBack, accountTypeDescriptions, accountTypeLabels, accountTypes } from '../accounts/presentation'
import { useSignedInUser } from '../auth/context'
import { ScreenHeader, cardClassName } from '../components/screen/Screen'
import { primaryButtonClassName, secondaryButtonClassName } from '../components/buttons'
import { FormAlert } from '../components/FormAlert'
import { TextField } from '../components/TextField'
import { todayInPanama } from '../lib/dates'
import { useFieldErrors } from '../lib/useFieldErrors'
import { formatMoney } from '../lib/money'
import { useNavigateWithNotice, type ScreenNotice } from '../lib/notice'
import { useSubmission } from '../lib/useSubmission'
import { useData } from '../state/context'
import { t } from '../i18n/t'

/** Create account: name, type, opening balance and the day its record starts. */
export function AccountCreate() {
  const { csrfToken } = useSignedInUser()
  const { isSubmitting, submit } = useSubmission()
  const navigate = useNavigateWithNotice()
  const { announce } = useData()
  const fromDashboard = useLocation().state?.fromDashboard === true
  const back = fromDashboard ? { to: '/dashboard', label: t('Panel') } : accountsBack
  const today = todayInPanama()

  const nameField = useRef<HTMLInputElement>(null)
  const firstTypeOption = useRef<HTMLInputElement>(null)
  const openingBalanceField = useRef<HTMLInputElement>(null)
  const openingDateField = useRef<HTMLInputElement>(null)
  const rateField = useRef<HTMLInputElement>(null)

  const [name, setName] = useState('')
  const [type, setType] = useState<AccountType | null>(fromDashboard ? 'spending' : null)
  const [openingBalance, setOpeningBalance] = useState('')
  const [isDebt, setIsDebt] = useState(false)
  const [openingDate, setOpeningDate] = useState(today)
  const [annualRatePercent, setAnnualRatePercent] = useState('')
  const { errors, setErrors, clearErrors } = useFieldErrors<AccountField>()

  const showErrors = (found: typeof errors) => {
    setErrors(found)
    if (found.name) nameField.current?.focus()
    else if (found.type) firstTypeOption.current?.focus()
    else if (found.openingBalance) openingBalanceField.current?.focus()
    else if (found.openingDate) openingDateField.current?.focus()
    else if (found.annualInterestRate) rateField.current?.focus()
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (isSubmitting) return
    const checked = validateNewAccount({ name, type, openingBalance, isDebt, openingDate, annualRatePercent }, today)
    if (!checked.ok) {
      showErrors(checked.errors)
      return
    }
    setErrors({})
    const outcome = await submit(
      () => createAccount(checked.account, csrfToken),
      (created) => {
        const state: ScreenNotice = {
          notice: t('Creaste {created} con un Saldo inicial de {openingBalance}.', { created: created.name, openingBalance: formatMoney(created.openingBalance) }),
        }
        if (fromDashboard) {
          announce(state.notice)
          navigate('/dashboard', { replace: true })
        } else {
          navigate('/accounts', { state })
        }
      },
    )
    if (outcome && !outcome.ok) showErrors(outcome.errors)
  }

  return (
    <>
      <ScreenHeader
        title={fromDashboard ? t('Crear tu primera Cuenta') : t('Crear cuenta')}
        back={back}
        intro={t('Ponle un nombre que reconozcas. Okane actualizará el Saldo con cada movimiento que registres.')}
      />

      <section className={`${cardClassName} max-w-[64rem]`}>
        <form onSubmit={handleSubmit} noValidate className="grid gap-5 md:grid-cols-2 md:gap-x-8">
          {errors.form && (
            <div className="md:col-span-2">
              <FormAlert>{errors.form.join(' ')}</FormAlert>
            </div>
          )}

          <div className="min-w-0 space-y-5">
            <TextField
              ref={nameField}
              id="account-name"
              label={t('Nombre')}
              autoComplete="off"
              maxLength={NAME_MAX_LENGTH}
              placeholder={t('Cuenta corriente')}
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                clearErrors('name')
              }}
              errors={errors.name}
            />

            <fieldset aria-describedby={errors.type ? 'account-type-error' : undefined}>
              <legend className="text-[0.9rem] font-medium text-ink-2">{t('Tipo de Cuenta')}</legend>
              <div className="mt-2 space-y-1.5">
                {accountTypes.map((option, index) => {
                  const selected = type === option
                  return (
                    <label
                      key={option}
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3 transition-colors duration-150 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${
                        selected ? 'border-primary bg-selected' : 'border-line hover:bg-surface-2'
                      }`}
                    >
                      <input
                        ref={index === 0 ? firstTypeOption : undefined}
                        type="radio"
                        name="account-type"
                        value={option}
                        checked={selected}
                        onChange={() => {
                          setType(option)
                          clearErrors('type')
                        }}
                        className="mt-1 size-4 shrink-0 accent-primary focus-visible:outline-none"
                      />
                      <span className="min-w-0">
                        <span className={`block text-[1rem] ${selected ? 'font-semibold' : 'font-medium'}`}>
                          {accountTypeLabels[option]}
                        </span>
                        <span className="mt-0.5 block text-[0.87rem] leading-snug text-ink-3">
                          {accountTypeDescriptions[option]}
                        </span>
                      </span>
                    </label>
                  )
                })}
              </div>
              {errors.type ? (
                <p id="account-type-error" className="mt-1.5 text-[0.9rem] text-critical">
                  {errors.type.join(' ')}
                </p>
              ) : (
                <p className="mt-1.5 text-[0.87rem] text-ink-3">{t('El tipo no se puede cambiar después.')}</p>
              )}
            </fieldset>
          </div>

          <div className="min-w-0 space-y-5">
            <div>
              <TextField
                ref={openingBalanceField}
                id="account-opening-balance"
                label={t('Saldo inicial')}
                inputMode="decimal"
                autoComplete="off"
                // A placeholder that reads as an example, so an empty field is not taken for a balance of zero.
                placeholder={type === 'spending' && isDebt ? t('Ej.: 312.45') : t('Ej.: 1250.00')}
                aria-required="true"
                value={openingBalance}
                onChange={(event) => {
                  setOpeningBalance(event.target.value)
                  clearErrors('openingBalance')
                }}
                hint={
                  type === 'spending' && isDebt
                    ? t('Obligatorio. Lo que debías al empezar. Se guardará en negativo y no podrás cambiarlo después.')
                    : t('Obligatorio; escribe 0 si empiezas sin dinero. El dinero que tenías en la fecha de inicio, en dólares. No podrás cambiar este monto después.')
                }
                errors={errors.openingBalance}
              />
              {type === 'spending' && (
                <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[0.95rem]">
                  <input
                    type="checkbox"
                    checked={isDebt}
                    onChange={(event) => setIsDebt(event.target.checked)}
                    className="mt-0.5 size-4 shrink-0 accent-primary"
                  />
                  <span>
                    {t('Es una deuda, como una tarjeta de crédito')}
                    <span className="block text-[0.87rem] text-ink-3">{t('Lo que debes resta de lo que puedes gastar.')}</span>
                  </span>
                </label>
              )}
            </div>

            <TextField
              ref={openingDateField}
              id="account-opening-date"
              label={t('Fecha de inicio del registro')}
              type="date"
              min="0001-02-01"
              max={today}
              value={openingDate}
              onChange={(event) => {
                setOpeningDate(event.target.value)
                clearErrors('openingDate')
              }}
              hint={t('Elige una fecha anterior si quieres registrar movimientos pasados. No podrás cambiarla después.')}
              errors={errors.openingDate}
            />

            {type === 'savings' && (
              <TextField
                ref={rateField}
                id="account-annual-rate"
                label={t('Tasa de interés anual (%)')}
                inputMode="decimal"
                autoComplete="off"
                placeholder="4.25"
                value={annualRatePercent}
                onChange={(event) => {
                  setAnnualRatePercent(event.target.value)
                  clearErrors('annualInterestRate')
                }}
                hint={t('Opcional. La que paga tu banco; sirve para proyectar tu ahorro.')}
                errors={errors.annualInterestRate}
              />
            )}
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row md:col-span-2 md:justify-end">
            <Link to={back.to} className={`${secondaryButtonClassName} sm:max-w-40`}>
              {t('Cancelar')}
            </Link>
            <button type="submit" disabled={isSubmitting} className={`${primaryButtonClassName} sm:max-w-64`}>
              {isSubmitting ? t('Creando cuenta…') : t('Crear cuenta')}
            </button>
          </div>
        </form>
      </section>
    </>
  )
}
