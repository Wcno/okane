import { Link, useLocation } from 'react-router-dom'
import { useSession } from '../auth/context'
import { isSignedOutState, isUserDeletedState, useSignOut } from '../auth/useSignOut'
import { AuthLayout } from '../components/AuthLayout'
import { primaryButtonClassName, secondaryButtonClassName } from '../components/buttons'
import { FormAlert } from '../components/FormAlert'
import { t, tx } from '../i18n/t'

/**
 * Opened by URL, it asks before closing the session, so a link from another
 * site never signs anyone out. The in-app controls sign out in one click and
 * land here in the closed state.
 */
export function Logout() {
  const { user } = useSession()
  const location = useLocation()
  const { progress, signOutNow } = useSignOut()

  if (!user && isUserDeletedState(location.state)) {
    return (
      <AuthLayout
        title={t('Eliminaste tu usuario')}
        intro={t('Borramos tu usuario y todos tus datos financieros. Puedes registrarte de nuevo con el mismo correo.')}
      >
        <p role="status" className="sr-only">
          {t('Usuario eliminado.')}
        </p>
        <Link to="/register" className={primaryButtonClassName}>
          {t('Crear un usuario nuevo')}
        </Link>
      </AuthLayout>
    )
  }

  if (!user && isSignedOutState(location.state)) {
    return (
      <AuthLayout
        title={t('Cerraste tu sesión')}
        intro={t('Nadie puede ver tus datos desde este dispositivo sin volver a iniciar sesión.')}
      >
        <p role="status" className="sr-only">
          {t('Sesión cerrada.')}
        </p>
        <Link to="/login" className={primaryButtonClassName}>
          {t('Iniciar sesión de nuevo')}
        </Link>
      </AuthLayout>
    )
  }

  if (!user) {
    return (
      <AuthLayout title={t('No hay una sesión abierta')} intro={t('Inicia sesión para ver tus finanzas.')}>
        <Link to="/login" className={primaryButtonClassName}>
          {t('Iniciar sesión')}
        </Link>
      </AuthLayout>
    )
  }

  const isClosing = progress.status === 'closing'
  return (
    <AuthLayout
      title={t('¿Cerrar tu sesión?')}
      intro={
        <>
          {tx('Sesión iniciada como {email}. Para volver a ver tus datos tendrás que iniciar sesión de nuevo.', {
            email: <span className="font-medium text-ink">{user.email}</span>,
          })}
        </>
      }
    >
      <div className="space-y-3">
        {progress.status === 'failed' && <FormAlert>{progress.message}</FormAlert>}
        <button type="button" onClick={signOutNow} disabled={isClosing} className={primaryButtonClassName}>
          {isClosing ? t('Cerrando sesión…') : progress.status === 'failed' ? t('Reintentar') : t('Cerrar sesión')}
        </button>
        <Link to="/dashboard" className={secondaryButtonClassName}>
          {t('Volver al Panel')}
        </Link>
      </div>
    </AuthLayout>
  )
}
