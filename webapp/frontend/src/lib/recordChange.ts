import { t } from '../i18n/t'

/** What happened to a record; the notice says it in words. */
export type RecordChange = 'created' | 'updated' | 'deleted'

/** The verb of the notice, in the past and in the second person. */
export const changeVerbs: Record<RecordChange, string> = {
  created: t('Registraste'),
  updated: t('Guardaste'),
  deleted: t('Eliminaste'),
}
