import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { requestPasswordReset } from '../auth/api'
import { useSession } from '../auth/context'
import { validateRecoveryEmail, type FormErrors } from '../auth/validation'
import { AuthLayout, AuthSwitch } from '../components/AuthLayout'
import { primaryButtonClassName, secondaryButtonClassName } from '../components/buttons'
import { FormAlert } from '../components/FormAlert'
import { TextField } from '../components/TextField'
import { useFieldErrors } from '../lib/useFieldErrors'
import { t, tx } from '../i18n/t'

export function ForgotPassword() {
  const location = useLocation()
  const { csrfToken } = useSession()
  const emailField = useRef<HTMLInputElement>(null)

  const [email, setEmail] = useState('')
  const { errors, setErrors, clearErrors } = useFieldErrors<'email' | 'form'>()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)

  const showErrors = (found: FormErrors<'email'>) => {
    setErrors(found)
    if (found.email) emailField.current?.focus()
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (isSubmitting) return
    const found = validateRecoveryEmail(email)
    if (Object.keys(found).length > 0) {
      showErrors(found)
      return
    }
    setErrors({})
    setIsSubmitting(true)
    const outcome = await requestPasswordReset(email.trim(), csrfToken)
    setIsSubmitting(false)
    if (outcome.ok) setSentTo(email.trim())
    else showErrors(outcome.errors)
  }

  if (sentTo !== null) {
    return (
      <AuthLayout title={t('Revisa tu correo')}>
        <div className="space-y-5">
          {/* The same words for every email, so the screen never says who is registered. */}
          <p role="status">
            {tx('Si hay un usuario con el correo {email}, le enviamos un enlace para elegir una contraseña nueva. Sirve una sola vez y caduca pronto.', {
              email: <span className="font-medium break-all">{sentTo}</span>,
            })}
          </p>
          <p className="text-[0.95rem] text-ink-2">
            {t('Si no llega en unos minutos, revisa la carpeta de correo no deseado o pide otro enlace.')}
          </p>
          <div className="space-y-3">
            <Link to="/login" state={location.state} className={primaryButtonClassName}>
              {t('Volver a iniciar sesión')}
            </Link>
            <button type="button" onClick={() => setSentTo(null)} className={secondaryButtonClassName}>
              {t('Pedir otro enlace')}
            </button>
          </div>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title={t('Recuperar tu contraseña')}
      intro={t('Escribe tu correo para recibir un enlace y elegir una contraseña nueva.')}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {errors.form && <FormAlert>{errors.form.join(' ')}</FormAlert>}

        <TextField
          ref={emailField}
          id="email"
          label={t('Correo')}
          type="email"
          placeholder={t('tu@ejemplo.com')}
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(event) => {
            setEmail(event.target.value)
            clearErrors('email', 'form')
          }}
          errors={errors.email}
        />

        <button type="submit" disabled={isSubmitting} className={primaryButtonClassName}>
          {isSubmitting ? t('Enviando enlace…') : t('Enviar enlace')}
        </button>
      </form>
      <AuthSwitch question={t('¿Recordaste tu contraseña?')} to="/login" state={location.state}>
        {t('Inicia sesión')}
      </AuthSwitch>
    </AuthLayout>
  )
}
