import { readJson, write, type FieldErrors, type Outcome } from '../lib/http'
import { t } from '../i18n/t'

/** A Transfer as api-service describes it. The amount stays a decimal string. */
export interface Transfer {
  id: number
  amount: string
  sourceAccountId: number
  destinationAccountId: number
  date: string
  description: string
}

/** What registering or correcting a Transfer sends: every field, the date included. */
export type TransferInput = Omit<Transfer, 'id'>

export type TransferField = 'amount' | 'sourceAccountId' | 'destinationAccountId' | 'date' | 'description'
export type TransferErrors = FieldErrors<TransferField>

const LIST_FAILED = t('Okane no pudo consultar tus transferencias. Espera un momento e inténtalo de nuevo.')
const TRANSFER_GONE = t('Esta transferencia ya no existe. Vuelve a tus transferencias para ver la lista al día.')
const ACCOUNT_OR_TRANSFER_GONE =
  t('No encontramos esta transferencia o una de las Cuentas elegidas. Vuelve a tus transferencias para ver la lista al día.')


interface TransferBody {
  id: number
  amount: string
  source_account_id: number
  destination_account_id: number
  date: string
  description: string
}

const toTransfer = (body: TransferBody): Transfer => ({
  id: body.id,
  amount: body.amount,
  sourceAccountId: body.source_account_id,
  destinationAccountId: body.destination_account_id,
  date: body.date,
  description: body.description,
})

const toBody = (transfer: TransferInput) => ({
  amount: transfer.amount,
  source_account_id: transfer.sourceAccountId,
  destination_account_id: transfer.destinationAccountId,
  date: transfer.date,
  description: transfer.description,
})

const FORM_FIELDS: Record<string, TransferField> = {
  amount: 'amount',
  source_account_id: 'sourceAccountId',
  destination_account_id: 'destinationAccountId',
  date: 'date',
  description: 'description',
}

/** One Transfer; throws NotFoundError when it is not the User's or no longer exists. */
export async function getTransfer(id: number): Promise<Transfer> {
  return toTransfer(await readJson<TransferBody>(`/api/transfers/${id}`, { failed: LIST_FAILED, gone: TRANSFER_GONE }))
}

const readTransfer = async (response: Response) => toTransfer(await response.json())

export function createTransfer(transfer: TransferInput, csrfToken: string): Promise<Outcome<Transfer, TransferField>> {
  return write({
    method: 'POST',
    path: '/api/transfers',
    csrfToken,
    body: toBody(transfer),
    fields: FORM_FIELDS,
    gone: t('Una de las Cuentas ya no existe. Elige otra para registrar la transferencia.'),
    read: readTransfer,
  })
}

export function updateTransfer(
  id: number,
  transfer: TransferInput,
  csrfToken: string,
): Promise<Outcome<Transfer, TransferField>> {
  return write({
    method: 'PUT',
    path: `/api/transfers/${id}`,
    csrfToken,
    body: toBody(transfer),
    fields: FORM_FIELDS,
    gone: ACCOUNT_OR_TRANSFER_GONE,
    read: readTransfer,
  })
}

export function deleteTransfer(id: number, csrfToken: string): Promise<Outcome<void, TransferField>> {
  return write({
    method: 'DELETE',
    path: `/api/transfers/${id}`,
    csrfToken,
    gone: TRANSFER_GONE,
    read: async () => undefined,
  })
}
