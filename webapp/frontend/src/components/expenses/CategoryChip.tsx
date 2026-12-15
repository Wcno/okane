import type { CSSProperties } from 'react'
import type { LucideIcon } from 'lucide-react'
import { categoryById } from '../../categories/catalog'

/** A tinted icon chip in a Category's tone (DESIGN.md, Ficha de Categoría), for a Category that may not exist yet. */
export function ToneChip({ icon: Icon, tone, size = 40 }: { icon: LucideIcon; tone: string; size?: 36 | 40 }) {
  return (
    <span
      style={{ '--tone': tone } as CSSProperties}
      className={`grid shrink-0 place-items-center rounded-xl bg-[color-mix(in_oklab,var(--tone)_15%,transparent)] text-[color-mix(in_oklab,var(--tone)_68%,var(--ink))] ${
        size === 36 ? 'size-8 sm:size-[36px]' : 'size-[40px]'
      }`}
    >
      <Icon size={size === 36 ? 18 : 19} aria-hidden="true" />
    </span>
  )
}

/** The tinted icon chip of a Category (DESIGN.md, Ficha de Categoría); the name always sits beside it. */
export function CategoryChip({ categoryId, size = 40 }: { categoryId: number; size?: 36 | 40 }) {
  const { icon, tone } = categoryById(categoryId)
  return <ToneChip icon={icon} tone={tone} size={size} />
}
