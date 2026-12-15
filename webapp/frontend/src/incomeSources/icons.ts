import { ArrowDownToLine, Banknote, BriefcaseBusiness, HandCoins, Laptop, Percent, type LucideIcon } from 'lucide-react'

/** The icon of each initial Income Source, by its key; the User's own share one. */
const ICONS: Record<string, LucideIcon> = {
  salary: BriefcaseBusiness,
  freelance: Laptop,
  interest: Percent,
  other: Banknote,
}

/** The icon of an Income Source: its own for the initial ones, coins for the User's, the Income arrow for none. */
export const sourceIcon = (key: string | null | undefined, unassigned = false): LucideIcon =>
  unassigned ? ArrowDownToLine : ((key ? ICONS[key] : undefined) ?? HandCoins)
