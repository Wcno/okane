import { Wallet } from 'lucide-react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { listAccounts, type Account } from '../accounts/api'
import { useSignedInUser } from '../auth/context'
import { TradeEditor } from '../components/investments/TradeEditor'
import { EmptyState, Pending, ScreenHeader } from '../components/screen/Screen'
import { loadSeries } from '../investments/history'
import { recordTrade, type TradeKind } from '../investments/api'
import { tradingAccounts } from '../investments/form'
import { positionsBack, tradeNotice } from '../investments/presentation'
import { presetFrom, type TradePreset } from '../investments/tradePreset'
import { todayInPanama } from '../lib/dates'
import { useNavigateWithNotice, type ScreenNotice } from '../lib/notice'
import { useLoaded } from '../lib/useLoaded'
import { t } from '../i18n/t'

const headings: Record<TradeKind, { title: string; intro: string }> = {
  buy: {
    title: t('Registrar compra'),
    intro:
      t('Anota lo que compraste. El importe sale del efectivo de la Cuenta de inversión, aunque la deje en negativo.'),
  },
  sell: {
    title: t('Registrar venta'),
    intro:
      t('Anota lo que vendiste. El importe vuelve al efectivo de la Cuenta y no puede superar las unidades que tienes.'),
  },
  dividend: {
    title: t('Registrar dividendo'),
    intro:
      t('Anota el efectivo que te pagó un Activo que tienes. Entra en la Cuenta de inversión y cuenta como Rendimiento, no como Aporte.'),
  },
}

/** The Account the form starts on: the one the link chose when it can take trades, else the first. */
const presetAccount = (accounts: Account[], preset: TradePreset | null) =>
  accounts.find((account) => account.id === preset?.accountId)?.id ?? accounts[0].id

/** Records a purchase, a sale or a Dividend of an Asset in an investment Account. */
export function Trade({ kind }: { kind: TradeKind }) {
  const { csrfToken } = useSignedInUser()
  const navigate = useNavigateWithNotice()
  const location = useLocation()
  const preset = useNavigationType() === 'POP' ? null : presetFrom(location.state)
  const source = new URLSearchParams(location.search).get('kind')
  const events = kind === 'dividend' && source === 'securities'
  const back = events
    ? { to: '/investments/securities?tab=eventos', label: t('Bolsa de valores') }
    : source === 'crypto' || preset?.asset.assetType === 'Digital Currency'
      ? { to: '/investments/crypto?tab=activos', label: t('Criptomonedas') }
      : positionsBack
  const { state, retry } = useLoaded(
    async () => {
      const accounts = tradingAccounts(await listAccounts())
      if (kind !== 'dividend') return { accounts, purchases: undefined }
      const { history } = await loadSeries('securities', '1D')
      const purchases = history.filter((m) => m.type === 'buy')
      return { accounts: accounts.filter((a) => purchases.some((m) => m.account_id === a.id)), purchases }
    },
    { scope: kind },
  )

  return (
    <>
      <ScreenHeader title={headings[kind].title} back={back} intro={headings[kind].intro} />
      {state.status !== 'ready' ? (
        <Pending state={state} retry={retry} loading={t('Cargando tus Cuentas…')} />
      ) : state.value.accounts.length === 0 ? (
        kind === 'dividend' ? (
          <EmptyState
            icon={Wallet}
            title={t('Sin valores para registrar dividendos')}
            text={t('Necesitas una cuenta con compras de acciones o fondos.')}
            action={{ to: '/investments/securities', label: t('Bolsa de valores') }}
          />
        ) : (
          <EmptyState
            icon={Wallet}
            title={t('Necesitas una Cuenta de inversión')}
            text={t('Una compra, una venta o un dividendo se registra en el efectivo de tu bróker. Crea esa Cuenta y vuelve aquí.')}
            action={{ to: '/accounts/create', label: t('Crear cuenta') }}
          />
        )
      ) : (
        <TradeEditor
          purchases={state.value.purchases}
          cancelTo={back.to}
          kind={kind}
          initial={{
            accountId: presetAccount(state.value.accounts, preset),
            asset: preset?.asset ?? null,
            units: '',
            unitPrice: '',
            commission: '',
            amount: '',
            date: todayInPanama(),
          }}
          accounts={state.value.accounts}
          save={(trade) => recordTrade(kind, trade, csrfToken)}
          onSaved={(trade, asset) => {
            const account = state.value.accounts.find((candidate) => candidate.id === trade.accountId)
            const notice: ScreenNotice = {
              notice: tradeNotice('created', trade, asset, {
                name: account?.name ?? t('la Cuenta'),
                balance: trade.accountBalance,
              }),
              refreshAssetId: kind === 'buy' ? asset.id : undefined,
            }
            navigate(
              asset.assetType === 'Digital Currency'
                ? '/investments/crypto?tab=activos'
                : events
                  ? back.to
                  : positionsBack.to,
              { state: notice },
            )
          }}
        />
      )}
    </>
  )
}
