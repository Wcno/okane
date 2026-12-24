import { useSearchParams } from 'react-router-dom'
import { useSignedInUser } from '../../auth/context'
import { SessionEndedError, write } from '../../lib/http'
import { toAsset } from '../../investments/api'
import { Search } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ASSET_QUERY_MAX_LENGTH, searchAssets, type Asset, type AssetSearch } from '../../investments/api'
import { providerName } from '../../investments/presentation'
import { useSessionEnd } from '../../lib/useSessionEnd'
import { smallSecondaryButtonClassName } from '../buttons'
import { TextField } from '../TextField'
import { FieldError } from '../record/RecordFields'
import { t } from '../../i18n/t'

type Lookup =
  | { status: 'idle' }
  | { status: 'searching' }
  | { status: 'failed'; message: string }
  | ({ status: 'found' } & AssetSearch)

const NOT_FOUND =
  t('No encontramos Activos con esa búsqueda. Prueba con el símbolo, por ejemplo AAPL, o con parte del nombre.')
const PROVIDER_DOWN =
  t('No pudimos consultar el servicio de cotizaciones, así que solo vemos los Activos que Okane ya conoce.')

/** The pause after the last key before the search runs, to spare the quotes provider's limit. */
const SEARCH_DELAY_MS = 350

const resultsCount = (count: number) => (count === 1 ? t('1 resultado') : t('{count} resultados', { count }))

function listing(asset: Asset) {
  return `${asset.market} · ${asset.currency || t('Moneda sin confirmar')} · ${providerName(asset.provider)}`
}

/**
 * Picks an Asset from the catalog: the User searches by symbol or name and
 * chooses one result, so there is no free text and two markets stay apart.
 * It is a combobox (WAI-ARIA): the search runs after a pause in typing or on Enter,
 * the arrows walk the listbox of results, Enter picks and Escape closes it.
 */
export function AssetPicker({
  id,
  dividend,
  eligible,
  asset,
  onChange,
  errors,
}: {
  id: string
  dividend?: boolean
  eligible?: number[]
  asset: Asset | null
  onChange: (asset: Asset | null) => void
  errors?: string[]
}) {
  const rawKind = useSearchParams()[0].get('kind')
  const allowed = eligible?.join(',')
  const kind = dividend ? 'securities' : rawKind === 'crypto' || rawKind === 'securities' ? rawKind : undefined
  const [query, setQuery] = useState('')
  const [lookup, setLookup] = useState<Lookup>({ status: 'idle' })
  const [isOpen, setIsOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const endSession = useSessionEnd()
  const latestSearch = useRef(0)
  const pendingSearch = useRef<number>(undefined)
  const input = useRef<HTMLInputElement>(null)
  const changeButton = useRef<HTMLButtonElement>(null)
  const justChosen = useRef(false)

  // Choosing or clearing swaps the controls, so the keyboard follows to the one that replaces it.
  useEffect(() => {
    if (justChosen.current) {
      justChosen.current = false
      if (asset) changeButton.current?.focus()
      else input.current?.focus()
    }
  }, [asset])

  const runSearch = useCallback(
    async (text: string) => {
      const attempt = ++latestSearch.current
      setLookup({ status: 'searching' })
      try {
        const found = await searchAssets(text, kind)
        if (allowed !== undefined) {
          const ids = new Set(allowed.split(',').map(Number))
          found.assets = found.assets.filter((a) => ids.has(a.id))
        }
        if (attempt !== latestSearch.current) return
        setLookup({ status: 'found', ...found })
        setActive(-1)
        setIsOpen(found.assets.length > 0)
      } catch (failure) {
        if (attempt !== latestSearch.current || endSession(failure)) return
        setLookup({ status: 'failed', message: failure instanceof Error ? failure.message : t('No pudimos buscar.') })
        setIsOpen(false)
      }
    },
    [endSession, kind, allowed],
  )

  // Searching as the User types, after a pause.
  useEffect(() => {
    const text = query.trim()
    if (!text) return
    pendingSearch.current = window.setTimeout(() => void runSearch(text), SEARCH_DELAY_MS)
    return () => window.clearTimeout(pendingSearch.current)
  }, [query, runSearch])

  const type = (text: string) => {
    setQuery(text)
    // Never let Enter choose the previous symbol while the next search is debouncing.
    latestSearch.current++
    setLookup({ status: 'idle' })
    setIsOpen(false)
    setActive(-1)
  }

  const search = () => {
    window.clearTimeout(pendingSearch.current)
    const text = query.trim()
    if (!text) {
      input.current?.focus()
      return
    }
    void runSearch(text)
  }

  const results = lookup.status === 'found' ? lookup.assets : []
  const isListOpen = isOpen && results.length > 0
  const listId = `${id}-results`
  const optionId = (index: number) => `${id}-option-${index}`

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        if (results.length === 0) return
        event.preventDefault()
        const step = event.key === 'ArrowDown' ? 1 : -1
        setIsOpen(true)
        setActive((current) =>
          current < 0 ? (step === 1 ? 0 : results.length - 1) : (current + step + results.length) % results.length,
        )
        return
      }
      case 'Enter':
        // Enter picks the highlighted result or searches; it must not submit the operation being filled in.
        event.preventDefault()
        if (isListOpen && active >= 0) choose(results[active])
        else search()
        return
      case 'Escape':
        if (isListOpen) {
          event.preventDefault()
          setIsOpen(false)
          setActive(-1)
        }
    }
  }

  const choose = (chosen: Asset | null) => {
    window.clearTimeout(pendingSearch.current)
    latestSearch.current++
    justChosen.current = true
    onChange(chosen)
    setLookup({ status: 'idle' })
    setIsOpen(false)
    setActive(-1)
  }

  return (
    <div>
      {asset ? (
        <div>
          <input type="hidden" id={id} name="asset_id" value={asset.id} />
          <p id={`${id}-label`} className="text-[0.9rem] font-medium text-ink-2">
            {t('Activo')}
          </p>
          <div className="mt-1.5 flex items-center gap-3 rounded-2xl border border-line-strong bg-surface-2 p-3">
            <div className="min-w-0 flex-1" role="group" aria-labelledby={`${id}-label`}>
              <p className="break-words text-[1rem] font-semibold">{asset.symbol}</p>
              <p className="break-words text-[0.87rem] text-ink-3">
                {asset.name} · {listing(asset)}
              </p>
            </div>
            <button
              ref={changeButton}
              type="button"
              onClick={() => choose(null)}
              aria-label={t('Cambiar el Activo {symbol}', { symbol: asset.symbol })}
              className={`${smallSecondaryButtonClassName} shrink-0`}
            >
              {t('Cambiar')}
            </button>
          </div>
          {asset.currency !== 'USD' && (
            <p className="mt-2 text-[0.9rem] text-ink-2">
              {t('Escribe los importes en USD. Okane no convierte monedas ni actualiza el precio de este Activo.')}
            </p>
          )}
          <FieldError id={`${id}-error`} errors={errors} />
        </div>
      ) : (
        <>
          <TextField
            ref={input}
            id={`${id}-query`}
            name="asset_query"
            label={t('Activo')}
            value={query}
            onChange={(event) => type(event.target.value)}
            onKeyDown={handleKeyDown}
            role="combobox"
            aria-expanded={isListOpen}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={isListOpen && active >= 0 ? optionId(active) : undefined}
            autoComplete="off"
            maxLength={ASSET_QUERY_MAX_LENGTH}
            placeholder={t('Símbolo o nombre, por ejemplo AAPL')}
            errors={errors}
          />
          <button type="button" onClick={search} className={`${smallSecondaryButtonClassName} mt-2`}>
            <Search size={17} aria-hidden="true" />
            {t('Buscar')}
          </button>

          <div role="status" aria-live="polite" className="empty:hidden">
            {lookup.status === 'searching' && <p className="mt-2 text-[0.9rem] text-ink-3">{t('Buscando…')}</p>}
            {lookup.status === 'failed' && <p className="mt-2 text-[0.9rem] text-ink-2">{lookup.message}</p>}
            {lookup.status === 'found' && !lookup.providerAvailable && (
              <p className="mt-2 text-[0.9rem] text-ink-2">{PROVIDER_DOWN}</p>
            )}
            {lookup.status === 'found' && lookup.catalog === 'sample' && (
              <p className="mt-2 text-[0.9rem] text-ink-2">
                {t('Catálogo de ejemplo sin cotizaciones de mercado. Los precios se registran en USD.')}
                {!results.length &&
                  ` ${t('Este catálogo tiene pocos Activos. Pide a quien administra Okane que active la búsqueda completa.')}`}
              </p>
            )}
            {lookup.status === 'found' && lookup.assets.length === 0 && (
              <p className="mt-2 text-[0.9rem] text-ink-2">
                {dividend ? t('No hay compras de ese valor en esta cuenta.') : NOT_FOUND}
              </p>
            )}
            {lookup.status === 'found' && lookup.assets.length > 0 && (
              <p className="mt-2 text-[0.9rem] text-ink-3">{resultsCount(lookup.assets.length)}</p>
            )}
          </div>

          {!dividend && lookup.status === 'found' && !results.length && (
            <ManualAsset key={query} query={query} kind={kind} choose={choose} />
          )}
          <ul
            id={listId}
            role="listbox"
            aria-label={t('Resultados de la búsqueda')}
            hidden={!isListOpen}
            className="mt-2 divide-y divide-line rounded-2xl border border-line"
          >
            {results.map((found, index) => (
              <li
                key={found.id}
                id={optionId(index)}
                role="option"
                aria-selected={index === active}
                // Keeps the focus in the field, so the keyboard and the screen reader stay with the combobox.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(found)}
                className={`flex min-h-[56px] cursor-pointer items-center gap-3 px-3.5 py-2.5 transition-colors duration-150 hover:bg-surface-2 ${
                  index === active ? 'bg-selected' : ''
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-[1rem] font-semibold">{found.symbol}</span>
                  <span className="block break-words text-[0.87rem] text-ink-3">{found.name}</span>
                  <span className="block break-words text-[0.87rem] text-ink-3">{listing(found)}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function ManualAsset({
  query,
  kind,
  choose,
}: {
  query: string
  kind?: 'crypto' | 'securities'
  choose: (asset: Asset) => void
}) {
  const { csrfToken } = useSignedInUser()
  const end = useSessionEnd()
  const [symbol, setSymbol] = useState(query.trim().toUpperCase())
  const [name, setName] = useState('')
  const [type, setType] = useState(kind === 'crypto' ? 'Digital Currency' : 'Common Stock')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async () => {
    if (!/^[A-Z0-9./-]{1,15}$/.test(symbol))
      return setError(t('Revisa el símbolo. Usa hasta 15 letras, números, puntos, guiones o barras.'))
    if (!name.trim()) return setError(t('Escribe el nombre del Activo.'))
    setBusy(true)
    const result = await write<Asset, 'symbol' | 'name'>({
      path: '/api/investments/assets/manual',
      method: 'POST',
      csrfToken,
      fields: { symbol: 'symbol', name: 'name' },
      body: { symbol, name: name.trim(), asset_type: type, currency: 'USD' },
      read: async (response) => toAsset(await response.json()),
    })
    setBusy(false)
    if (result.ok) choose(result.value)
    else if (result.sessionEnded) end(new SessionEndedError())
    else setError(Object.values(result.errors).flat()[0] ?? t('No se pudo guardar el Activo.'))
  }
  return (
    <details className="mt-3 rounded-xl border border-line p-4">
      <summary className="cursor-pointer break-words font-semibold text-primary">{t('Agregar «{query}» a mano', { query })}</summary>
      <fieldset
        className="mt-3 grid gap-3"
        disabled={busy}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            void save()
          }
        }}
      >
        <p>{t('Solo tú verás este Activo. Usaremos tu precio manual o el de la última operación.')}</p>
        <TextField
          id="manual-symbol"
          name="symbol"
          label={t('Símbolo')}
          value={symbol}
          onChange={(e) => setSymbol(e.target.value.toUpperCase())}
          maxLength={15}
        />
        <TextField
          id="manual-name"
          name="asset_name"
          label={t('Nombre del Activo')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={160}
        />
        <label>
          {t('Tipo de Activo')}
          <select
            id="manual-type"
            name="asset_type"
            className="block min-h-11 w-full rounded-xl bg-surface-2 px-3"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            {kind !== 'crypto' && <option value="Common Stock">{t('Acción')}</option>}
            {kind !== 'crypto' && <option value="ETF">ETF</option>}
            {kind !== 'securities' && <option value="Digital Currency">{t('Criptomoneda')}</option>}
          </select>
        </label>
        <label>
          {t('Moneda')}{' '}
          <select id="manual-currency" name="currency" disabled className="bg-surface">
            <option>USD</option>
          </select>
        </label>
        {error && (
          <p role="alert" className="text-critical">
            {error}
          </p>
        )}
        <button type="button" onClick={save} className={smallSecondaryButtonClassName}>
          {t('Guardar Activo')}
        </button>
      </fieldset>
    </details>
  )
}
