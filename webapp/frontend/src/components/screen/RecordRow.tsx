import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { formatMoney, moneyColor } from '../../lib/money'

/**
 * One record of a list: the whole row is a link to the screen that edits it,
 * so a phone gives the name and the details all the width. Deleting is reached
 * from that screen. `action` says what the link opens; it is read after the
 * visible text, so the accessible name starts with what is on screen.
 * Every list of records (Gastos, Cuentas, Ingresos...) uses this row. Without `to` the
 * row is plain, for a record that cannot be opened; without `amount` it shows none.
 */
export function RecordRow({
  to,
  id,
  action,
  icon,
  title,
  details,
  amount,
  meter,
  trailing,
  signed = false,
  colorAmount = signed,
}: {
  to?: string
  /** The DOM id of the link, so a screen can move the keyboard to a row. */
  id?: string
  /** What the link does, in Spanish, e.g. "Editar gasto". */
  action?: string
  icon: ReactNode
  title: string
  details?: ReactNode
  meter?: ReactNode
  amount?: string
  /** A secondary figure under the amount, right-aligned, e.g. the Balance after a line. */
  trailing?: ReactNode
  /** Also prefix a positive amount with "+", for a list that mixes what came in and what went out. */
  signed?: boolean
  /** Color a balance or result whose positive sign is implicit in its label. */
  colorAmount?: boolean
}) {
  const content = (
    <>
      {icon}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 wrap-anywhere text-[1rem] font-semibold">{title}</span>
        {details && (
          <span className="mt-0.5 block break-words text-[0.87rem] leading-snug text-ink-3">{details}</span>
        )}
      </span>
      {amount !== undefined && (
        <span className="shrink-0 text-right">
          <span className={`block text-[1rem] font-semibold tabular-nums ${colorAmount ? moneyColor(amount) : ''}`}>
            {formatMoney(amount, { sign: signed })}
          </span>
          {trailing}
        </span>
      )}
      {meter && <span className="col-span-2 col-start-2">{meter}</span>}
      {to && action && <span className="sr-only">. {action}</span>}
    </>
  )
  const rowClassName = `-mx-2 min-h-[56px] items-center gap-x-3 rounded-xl px-2 py-3 ${
    meter ? 'grid grid-cols-[auto_minmax(0,1fr)_auto]' : 'flex'
  }`
  const origin = useLocation()
  if (!to) {
    return (
      <li id={id} className={rowClassName}>
        {content}
      </li>
    )
  }
  return (
    <li>
      <Link id={id} to={to} state={{ returnTo: origin.pathname + origin.search }} className={`${rowClassName} transition-colors duration-150 hover:bg-primary/5`}>
        {content}
      </Link>
    </li>
  )
}
