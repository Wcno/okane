import { RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth, useSignedInUser } from '../../auth/context'
import type { Asset, Position } from '../../investments/api'
import { formatPrice, priceOrigin, providerName } from '../../investments/presentation'
import { refreshMarketClose, type RefreshStatus } from '../../investments/price'
import { formatDay } from '../../lib/dates'
import { formatMoney } from '../../lib/money'
import { t } from '../../i18n/t'

const messages: Record<RefreshStatus, string> = {
  updated: t('Cierre consultado.'),
  current: t('Ya tienes el último cierre disponible.'),
  recent: t('Ya se solicitó el cierre en los últimos 15 minutos. Conservamos el último precio conocido.'),
  rate_limited: t('El proveedor alcanzó su límite de consultas. Conservamos el último precio conocido.'),
  unsupported: t('El cierre automático no está disponible para este Activo.'),
  unavailable: t('No se pudo consultar el cierre. Conservamos el último precio conocido.'),
}

function manualReason(asset: Asset) {
  if (asset.provider === 'sample') return t('Activo de ejemplo · sin cotización automática')
  if (asset.market === 'DIGITAL_CURRENCY') return t('Bolsa sin identificar. Puedes indicar un precio en USD.')
  if (asset.currency !== 'USD') return t('Sin conversión automática. Indica el precio en USD.')
  return t('Sin actualización automática. Puedes corregir el precio en USD.')
}

interface Props {
  position: Position
  onChange: () => void
  justBought?: boolean
}

/** A manual override can take precedence while the last market close remains useful. */
export function PositionPrice({ position, onChange, justBought = false }: Props) {
  const { asset, price, marketClose, canRefresh, closeCurrent } = position
  const { csrfToken } = useSignedInUser()
  const { reload } = useAuth()
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const attempted = useRef(false)

  const refresh = useCallback(async () => {
    if (pending) return
    setPending(true)
    setMessage('')
    try {
      const outcome = await refreshMarketClose(asset.id, csrfToken)
      if (!outcome.ok) {
        if (outcome.sessionEnded) reload()
        else setMessage(outcome.errors.form?.[0] ?? messages.unavailable)
        return
      }
      setMessage(messages[outcome.value])
      if (['updated', 'recent', 'current'].includes(outcome.value)) onChange()
    } catch {
      setMessage(messages.unavailable)
    } finally {
      setPending(false)
    }
  }, [asset.id, csrfToken, onChange, pending, reload])

  // A price lookup can fail independently of a purchase that has already been saved.
  useEffect(() => {
    if (!justBought || !canRefresh || closeCurrent || attempted.current) return
    attempted.current = true
    void refresh()
  }, [justBought, canRefresh, closeCurrent, refresh])

  return (
    <div className="wrap-anywhere text-[0.87rem] leading-snug text-ink-3">
      <p className="text-pretty">{priceOrigin(price, asset.provider)}</p>
      {marketClose && price.source !== 'provider' && (
        <div className="mt-2 border-l-2 border-line-strong pl-2.5 text-ink-2">
          {t('Cierre de {provider}', { provider: providerName(marketClose.provider) })} · {formatDay(marketClose.date)}
          <br />
          {t('{price} por unidad · {total} en total', { price: formatPrice(marketClose.price), total: formatMoney(marketClose.value) })}
        </div>
      )}
      {!canRefresh && <span className="mt-1 block text-pretty">{manualReason(asset)}</span>}
      {canRefresh && !closeCurrent && (
        <button
          type="button"
          aria-label={t('Actualizar cierre de {symbol}', { symbol: asset.symbol })}
          disabled={pending}
          onClick={() => void refresh()}
          className="mt-0.5 inline-flex min-h-11 items-center gap-1.5 rounded-md font-semibold text-primary hover:underline disabled:opacity-70 lg:min-h-9"
        >
          <RefreshCw size={15} aria-hidden="true" className={pending ? 'motion-safe:animate-spin' : undefined} />
          {pending ? t('Consultando…') : t('Actualizar cierre')}
        </button>
      )}
      <div role="status" className="text-ink-2 empty:hidden">{message}</div>
    </div>
  )
}
