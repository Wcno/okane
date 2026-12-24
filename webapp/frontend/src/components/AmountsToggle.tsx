import { Eye, EyeOff } from 'lucide-react'
import { setAmountsHidden, useAmountsHidden } from '../lib/amountVisibility'
import { t } from '../i18n/t'

/** Hides or shows every amount on screen, for using Okane where others can see it. */
export function AmountsToggle({ className = '' }: { className?: string }) {
  const hidden = useAmountsHidden()
  const Icon = hidden ? EyeOff : Eye
  const label = hidden ? t('Mostrar montos') : t('Ocultar montos')
  return (
    <button
      type="button"
      onClick={() => setAmountsHidden(!hidden)}
      aria-label={label}
      title={label}
      className={`grid size-11 shrink-0 place-items-center rounded-xl text-ink-2 transition-colors duration-150 hover:text-ink ${className}`}
    >
      <Icon size={20} strokeWidth={2} aria-hidden="true" />
    </button>
  )
}
