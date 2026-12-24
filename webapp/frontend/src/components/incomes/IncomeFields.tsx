import type { Account } from '../../accounts/api'
import { isOffered, UNASSIGNED_NAME, useSourceCatalog } from '../../incomeSources/catalog'
import type { IncomeErrors } from '../../incomes/api'
import type { IncomeDraft } from '../../incomes/form'
import { SelectField } from '../SelectField'
import { AccountAndDateFields, AmountField, DescriptionField } from '../record/RecordFields'
import { t } from '../../i18n/t'

/** The optional Income Source of an Income; «Sin fuente» leaves it without one. */
function SourceField({
  idPrefix,
  draft,
  onChange,
  errors,
}: {
  idPrefix: string
  draft: IncomeDraft
  onChange: (patch: Partial<IncomeDraft>) => void
  errors: IncomeErrors
}) {
  // An archived Income Source stays offered only while the Income being corrected still holds it.
  const options = useSourceCatalog().filter((source) => isOffered(source) || source.id === draft.incomeSourceId)
  return (
    <SelectField
      id={`${idPrefix}-source`}
      label={t('Fuente de ingreso')}
      value={draft.incomeSourceId === null ? '' : String(draft.incomeSourceId)}
      onChange={(value) => onChange({ incomeSourceId: value === '' ? null : Number(value) })}
      errors={errors.incomeSourceId}
    >
      <option value="">{UNASSIGNED_NAME}</option>
      {options.map((source) => (
        <option key={source.id} value={source.id}>
          {source.name}
          {isOffered(source) ? '' : ` ${t('(archivada)')}`}
        </option>
      ))}
    </SelectField>
  )
}

/** The fields of an Income: amount, Account, date, its optional Income Source and description. It has no Category. */
export function IncomeFields({
  idPrefix,
  draft,
  onChange,
  errors,
  accounts,
  accountNote,
}: {
  idPrefix: string
  draft: IncomeDraft
  onChange: (patch: Partial<IncomeDraft>) => void
  errors: IncomeErrors
  /** The Accounts the Income may name. */
  accounts: Account[]
  /** Explains the Account when the Income already lives on an archived one. */
  accountNote?: string
}) {
  const shared = { idPrefix, draft, onChange, errors }
  return (
    <>
      <AmountField {...shared} />
      <AccountAndDateFields {...shared} accounts={accounts} accountNote={accountNote} />
      <SourceField {...shared} />
      <DescriptionField {...shared} placeholder={t('Salario, intereses, venta')} />
    </>
  )
}
