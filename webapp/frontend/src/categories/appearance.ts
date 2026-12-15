/**
 * The hue of a Category follows the `key` api-service gives each User's copy of an initial
 * Category; ids are per Category, so nothing here depends on them. Only the first seven keys
 * have a hue, in the order of the validated palette (DESIGN.md, The Entity Keeps Its Hue Rule).
 * "Otros", the initial Categories added later and the ones the User creates are neutral.
 * The icon is the Category's own choice (`categories/icons.ts`).
 */
const hues: Record<string, number> = {
  housing: 1,
  food: 2,
  transport: 3,
  utilities: 4,
  health: 5,
  entertainment: 6,
  education: 7,
}

/** The CSS variable of a Category's hue; any Category beyond the seven hues, "Otros" included, is neutral. */
export const toneOf = (key: string | null): string => `var(--cat-${(key ? hues[key] : undefined) ?? 0})`
