import { useLocation } from 'react-router-dom'
import { AuthLayout, AuthSwitch } from '../components/AuthLayout'
import { CredentialsForm } from '../components/CredentialsForm'
import { t } from '../i18n/t'

export function Register() {
  const location = useLocation()
  return (
    <AuthLayout title={t('Crear tu usuario')} intro={t('Después podrás añadir tu primera Cuenta y ver cuánto puedes gastar este mes.')}>
      <CredentialsForm mode="register" />
      <AuthSwitch question={t('¿Ya tienes usuario?')} to="/login" state={location.state}>
        {t('Inicia sesión')}
      </AuthSwitch>
    </AuthLayout>
  )
}
