import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { submitCredentials } from '../auth/api'
import { useAuth, useSession } from '../auth/context'
import { NEW_PASSWORD_HINT, validateCredentials, type CredentialErrors, type CredentialsMode } from '../auth/validation'
import { useFieldErrors } from '../lib/useFieldErrors'
import { primaryButtonClassName } from './buttons'
import { FormAlert } from './FormAlert'
import { PasswordField } from './PasswordField'
import { TextField } from './TextField'
import { t } from '../i18n/t'

const SUBMIT_LABEL: Record<CredentialsMode, { idle: string; busy: string }> = {
  login: { idle: t('Iniciar sesión'), busy: t('Iniciando sesión…') },
  register: { idle: t('Crear usuario'), busy: t('Creando usuario…') },
}

export function CredentialsForm({ mode }: { mode: CredentialsMode }) {
  const location = useLocation()
  const { adopt } = useAuth()
  const { csrfToken } = useSession()
  const emailField = useRef<HTMLInputElement>(null)
  const passwordField = useRef<HTMLInputElement>(null)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { errors, setErrors, clearErrors } = useFieldErrors<keyof CredentialErrors>()
  const [isSubmitting, setIsSubmitting] = useState(false)

  const showErrors = (found: CredentialErrors) => {
    setErrors(found)
    if (found.email) emailField.current?.focus()
    else if (found.password) passwordField.current?.focus()
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (isSubmitting) return
    const found = validateCredentials(mode, { email, password })
    if (Object.keys(found).length > 0) {
      showErrors(found)
      return
    }
    setErrors({})
    setIsSubmitting(true)
    const outcome = await submitCredentials(mode, { email: email.trim(), password }, csrfToken)
    setIsSubmitting(false)
    // On success the guest-only route sends the User on to the screen they wanted.
    if (outcome.ok) adopt(outcome.session)
    else showErrors(outcome.errors)
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {errors.form && <FormAlert>{errors.form.join(' ')}</FormAlert>}

      <TextField
        ref={emailField}
        id="email"
        label={t('Correo')}
        type="email"
        placeholder={t('tu@ejemplo.com')}
        inputMode="email"
        autoComplete={mode === 'login' ? 'username' : 'email'}
        autoCapitalize="none"
        spellCheck={false}
        value={email}
        onChange={(event) => {
          setEmail(event.target.value)
          clearErrors('email', 'form')
        }}
        errors={errors.email}
      />

      <div>
        <PasswordField
          ref={passwordField}
          id="password"
          label={t('Contraseña')}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
            clearErrors('password', 'form')
          }}
          hint={mode === 'register' && !errors.password ? NEW_PASSWORD_HINT : undefined}
          errors={errors.password}
        />
        {mode === 'login' && (
          <div className="mt-2 text-right">
            <Link
              to="/forgot-password"
              state={location.state}
              className="inline-block py-1 text-[0.95rem] font-medium text-primary underline decoration-primary/40 hover:decoration-primary"
            >
              {t('¿Olvidaste tu contraseña?')}
            </Link>
          </div>
        )}
      </div>

      <button type="submit" disabled={isSubmitting} className={primaryButtonClassName}>
        {isSubmitting ? SUBMIT_LABEL[mode].busy : SUBMIT_LABEL[mode].idle}
      </button>
    </form>
  )
}
