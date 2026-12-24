import { useLocation } from 'react-router-dom'
import { isPasswordResetState } from '../auth/redirect'
import { AuthLayout, AuthSwitch } from '../components/AuthLayout'
import { CredentialsForm } from '../components/CredentialsForm'
import { FormNotice } from '../components/FormAlert'
import { t } from '../i18n/t'

export function Login() {
  const location = useLocation()
  return (
    <AuthLayout title={t('Iniciar sesión')} intro={t('Ingresa tu correo y contraseña para continuar.')}>
      {isPasswordResetState(location.state) && (
        <div className="mb-5">
          <FormNotice>{t('Tu contraseña se cambió. Inicia sesión con la nueva.')}</FormNotice>
        </div>
      )}
      <CredentialsForm mode="login" />
      <AuthSwitch question={t('¿Es tu primera vez en Okane?')} to="/register" state={location.state}>
        {t('Regístrate')}
      </AuthSwitch>
    </AuthLayout>
  )
}
