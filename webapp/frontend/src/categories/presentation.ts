import type { Category } from './api'
import { t } from '../i18n/t'

export const categoriesBack = { to: '/categories', label: t('Categorías') }

/** The Categories screen lists the ones in use first and the archived ones apart. */
export function groupCategories(categories: Category[]) {
  return {
    active: categories.filter((category) => category.archivedAt === null),
    archived: categories.filter((category) => category.archivedAt !== null),
  }
}

/** What happened to a Category; the notice says it in Spanish. */
export type CategoryChange = 'created' | 'renamed' | 'archived' | 'deleted'

const changeNotices: Record<CategoryChange, (name: string) => string> = {
  created: (name) => t('Creaste la Categoría {name}.', { name }),
  renamed: (name) => t('Guardaste los cambios de la Categoría {name}.', { name }),
  archived: (name) => t('Archivaste la Categoría {name}. Sus Gastos y Presupuestos pasados se siguen viendo.', { name }),
  deleted: (name) => t('Eliminaste la Categoría {name}.', { name }),
}

export const categoryNotice = (change: CategoryChange, category: Pick<Category, 'name'>) =>
  changeNotices[change](category.name)
