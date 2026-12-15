import { useLocation } from 'react-router-dom'
import { isPasswordResetState } from '../auth/redirect'
import { AuthLayout, AuthSwitch } from '../components/AuthLayout'
import { CredentialsForm } from '../components/CredentialsForm'
import { FormNotice } from '../components/FormAlert'

export function Login() {
  const location = useLocation()
  return (
    <AuthLayout title="Iniciar sesión" intro="Ingresa tu correo y contraseña para continuar.">
      {isPasswordResetState(location.state) && (
        <div className="mb-5">
          <FormNotice>Tu contraseña se cambió. Inicia sesión con la nueva.</FormNotice>
        </div>
      )}
      <CredentialsForm mode="login" />
      <AuthSwitch question="¿Es tu primera vez en Okane?" to="/register" state={location.state}>
        Regístrate
      </AuthSwitch>
    </AuthLayout>
  )
}
