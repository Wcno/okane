import { DASHBOARD_SECTIONS, type DashboardSection } from './api'
import { t } from '../i18n/t'

export { DASHBOARD_SECTIONS }

/** What the settings list calls each section of the Panel. */
export const dashboardSectionNames: Record<DashboardSection, string> = {
  available: t('Disponible hasta fin de mes'),
  budgets: t('Restante por Categoría'),
  net_worth: t('Patrimonio'),
  upcoming: t('Comprometido'),
  accounts: t('Cuentas'),
}
