import type { ReactNode } from 'react'
import type { Category, CategoryField, CategoryInput } from '../../categories/api'
import { NAME_MAX_LENGTH, validateCategory, type CategoryDraft } from '../../categories/form'
import { iconBySlug } from '../../categories/icons'
import type { Outcome } from '../../lib/http'
import { useRecordForm } from '../../lib/useRecordForm'
import { RecordEditor } from '../record/RecordEditor'
import { ToneChip } from '../expenses/CategoryChip'
import { TextField } from '../TextField'
import { IconField } from './IconField'
import { t } from '../../i18n/t'

/** The card with the form that creates or edits one Category; Create and Edit differ in what they pass. */
export function CategoryEditor({
  initial,
  tone,
  save,
  onSaved,
  submitLabel,
  submittingLabel,
  children,
}: {
  initial: CategoryDraft
  /** The hue of the Category's chip: its own when editing, neutral for a new one. */
  tone: string
  save: (input: CategoryInput) => Promise<Outcome<Category, CategoryField>>
  onSaved: (category: Category) => void | Promise<void>
  submitLabel: string
  submittingLabel: string
  /** Extra content below the buttons, such as the way to the archive screen. */
  children?: ReactNode
}) {
  const { form, draft, change, errors, isSubmitting, submit } = useRecordForm<
    CategoryDraft,
    CategoryField,
    CategoryInput,
    Category
  >({ initial, validate: validateCategory, save, onSaved })

  return (
    <RecordEditor
      formRef={form}
      onSubmit={submit}
      isSubmitting={isSubmitting}
      formError={errors.form}
      submitLabel={submitLabel}
      submittingLabel={submittingLabel}
      cancelTo="/categories"
      fields={
        <>
          <div className="flex items-end gap-3">
            <ToneChip icon={iconBySlug(draft.icon)} tone={tone} />
            <div className="min-w-0 flex-1">
              <TextField
                id="category-name"
                label={t('Nombre')}
                autoComplete="off"
                maxLength={NAME_MAX_LENGTH}
                placeholder={t('Gimnasio')}
                value={draft.name}
                onChange={(event) => change({ name: event.target.value })}
                errors={errors.name}
              />
            </div>
          </div>
          <IconField value={draft.icon} onChange={(icon) => change({ icon })} errors={errors.icon} />
        </>
      }
    >
      {children}
    </RecordEditor>
  )
}
