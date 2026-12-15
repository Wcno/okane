import { useLocation } from 'react-router-dom'
import { AuthLayout, AuthSwitch } from '../components/AuthLayout'
import { CredentialsForm } from '../components/CredentialsForm'

export function Register() {
  const location = useLocation()
  return (
    <AuthLayout title="Crear tu usuario" intro="Después podrás añadir tu primera Cuenta y ver cuánto puedes gastar este mes.">
      <CredentialsForm mode="register" />
      <AuthSwitch question="¿Ya tienes usuario?" to="/login" state={location.state}>
        Inicia sesión
      </AuthSwitch>
    </AuthLayout>
  )
}
