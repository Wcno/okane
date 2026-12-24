import type { ReactNode } from 'react'
import type { IncomeSource, IncomeSourceField, IncomeSourceInput } from '../../incomeSources/api'
import { NAME_MAX_LENGTH, validateIncomeSource, type IncomeSourceDraft } from '../../incomeSources/form'
import { incomeSourcesBack } from '../../incomeSources/presentation'
import type { Outcome } from '../../lib/http'
import { useRecordForm } from '../../lib/useRecordForm'
import { RecordEditor } from '../record/RecordEditor'
import { TextField } from '../TextField'
import { IncomeSourceChip } from './IncomeSourceChip'
import { t } from '../../i18n/t'

/** The card with the form that creates or renames one Income Source; Create and Edit differ in what they pass. */
export function IncomeSourceEditor({
  initial,
  sourceKey,
  save,
  onSaved,
  submitLabel,
  submittingLabel,
  children,
}: {
  initial: IncomeSourceDraft
  /** The key of the Income Source being edited, which fixes its icon; null for a new one. */
  sourceKey: string | null
  save: (input: IncomeSourceInput) => Promise<Outcome<IncomeSource, IncomeSourceField>>
  onSaved: (source: IncomeSource) => void | Promise<void>
  submitLabel: string
  submittingLabel: string
  /** Extra content below the buttons, such as the way to the archive screen. */
  children?: ReactNode
}) {
  const { form, draft, change, errors, isSubmitting, submit } = useRecordForm<
    IncomeSourceDraft,
    IncomeSourceField,
    IncomeSourceInput,
    IncomeSource
  >({ initial, validate: validateIncomeSource, save, onSaved })

  return (
    <RecordEditor
      formRef={form}
      onSubmit={submit}
      isSubmitting={isSubmitting}
      formError={errors.form}
      submitLabel={submitLabel}
      submittingLabel={submittingLabel}
      cancelTo={incomeSourcesBack.to}
      fields={
        <div className="flex items-end gap-3">
          <IncomeSourceChip sourceKey={sourceKey} />
          <div className="min-w-0 flex-1">
            <TextField
              id="income-source-name"
              label={t('Nombre')}
              autoComplete="off"
              maxLength={NAME_MAX_LENGTH}
              placeholder={t('Alquiler de cuarto')}
              value={draft.name}
              onChange={(event) => change({ name: event.target.value })}
              errors={errors.name}
            />
          </div>
        </div>
      }
    >
      {children}
    </RecordEditor>
  )
}
