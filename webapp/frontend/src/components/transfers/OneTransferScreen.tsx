import type { ReactNode } from 'react'
import type { Account } from '../../accounts/api'
import { getTransfer, type Transfer } from '../../transfers/api'
import { transfersBack } from '../../transfers/presentation'
import { OneRecordScreen, type OneRecordWording } from '../record/OneRecordScreen'
import { t } from '../../i18n/t'

const wording: OneRecordWording = {
  back: transfersBack,
  loading: t('Cargando la transferencia…'),
  notHere: {
    title: t('No encontramos esta transferencia'),
    text: t('Puede que la hayas eliminado o que la dirección esté incompleta. Vuelve a tus transferencias para elegirla de la lista.'),
  },
}

/** Frame of the screens that act on one Transfer, named by the `:id` of the route. */
export function OneTransferScreen({
  title,
  children,
}: {
  title: string
  children: (transfer: Transfer, accounts: Account[]) => ReactNode
}) {
  return (
    <OneRecordScreen title={title} load={getTransfer} wording={wording}>
      {children}
    </OneRecordScreen>
  )
}
