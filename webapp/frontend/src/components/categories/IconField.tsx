import { CATEGORY_ICONS } from '../../categories/icons'
import { FieldError } from '../record/RecordFields'
import { t } from '../../i18n/t'

/** Preview the selected icon in the Category chip beside the name. */
export function IconField({
  value,
  onChange,
  errors,
}: {
  value: string
  onChange: (icon: string) => void
  errors?: string[]
}) {
  return (
    <fieldset aria-describedby={errors ? 'category-icon-error' : undefined}>
      <legend className="text-[0.9rem] font-medium text-ink-2">{t('Icono')}</legend>
      <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1.5">
        {CATEGORY_ICONS.map(({ slug, icon: Icon, label }) => {
          const selected = value === slug
          return (
            <label
              key={slug}
              title={label}
              className={`grid aspect-square min-h-[44px] cursor-pointer place-items-center rounded-xl border transition-colors duration-150 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${
                selected ? 'border-primary bg-selected text-primary ring-1 ring-primary' : 'border-line text-ink-2 hover:bg-surface-2 hover:text-primary'
              }`}
            >
              <input
                type="radio"
                name="category-icon"
                value={slug}
                checked={selected}
                onChange={() => onChange(slug)}
                aria-label={label}
                aria-invalid={Boolean(errors)}
                className="sr-only"
              />
              <Icon size={20} strokeWidth={selected ? 2.25 : 2} aria-hidden="true" />
            </label>
          )
        })}
      </div>
      <FieldError id="category-icon-error" errors={errors} />
    </fieldset>
  )
}
