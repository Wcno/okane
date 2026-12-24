import { amountsHidden } from '../../lib/amountVisibility'
import { formatMoney, moneyColor, moneyParts } from '../../lib/money'
import { t } from '../../i18n/t'

/** The dominant figure of a card (`secondary` for a supporting one); a screen reader gets the whole amount as plain text. */
export function BigFigure({ amount, secondary = false }: { amount: string; secondary?: boolean }) {
  const hidden = amountsHidden()
  const { sign, integer, cents } = hidden ? { sign: '', integer: '••••', cents: '' } : moneyParts(amount)
  const color = moneyColor(amount)
  return (
    <p
      className={`mt-2 [container-type:inline-size] wrap-anywhere font-semibold leading-none tracking-[-0.035em] ${
        secondary ? 'text-[2.2rem] lg:text-[2.6rem]' : 'text-[3.2rem] lg:text-[4.25rem]'
      }`}
    >
      <span className="sr-only">{hidden ? t('Monto oculto') : formatMoney(amount)}</span>
      <span
        aria-hidden="true"
        className={color}
        style={{ fontSize: `min(1em, ${150 / (sign.length + integer.length + 2)}cqi)` }}
      >
        {sign}
        <span className={`mr-0.5 text-[0.62em] font-medium ${color ? '' : 'text-ink-3'}`}>$</span>
        {integer}
        {!hidden && (
          <span className={`text-[0.5em] font-medium tracking-[-0.01em] ${color ? '' : 'text-ink-2'}`}>.{cents}</span>
        )}
      </span>
    </p>
  )
}
