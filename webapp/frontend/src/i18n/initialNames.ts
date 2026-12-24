import { language } from './t'

/**
 * The Categories and Income Sources every User starts from are stored with a Spanish name,
 * by the key that says which one a copy is (api-service, `provisioning.py`). `other` is a
 * key of both catalogs, so the Spanish name tells them apart.
 */
const INITIAL_NAMES: Record<string, [spanish: string, english: string][]> = {
  housing: [['Vivienda', 'Housing']],
  food: [['Alimentación', 'Food']],
  transport: [['Transporte', 'Transport']],
  utilities: [['Servicios', 'Utilities']],
  health: [['Salud', 'Health']],
  entertainment: [['Entretenimiento', 'Entertainment']],
  education: [['Educación', 'Education']],
  other: [
    ['Otros', 'Other'],
    ['Otros ingresos', 'Other income'],
  ],
  shopping: [['Compras', 'Shopping']],
  clothing: [['Ropa', 'Clothing']],
  pets: [['Mascotas', 'Pets']],
  travel: [['Viajes', 'Travel']],
  beauty: [['Belleza', 'Beauty']],
  subscriptions: [['Suscripciones', 'Subscriptions']],
  gifts: [['Regalos', 'Gifts']],
  insurance: [['Seguros', 'Insurance']],
  salary: [['Salario', 'Salary']],
  freelance: [['Trabajo independiente', 'Freelance work']],
  interest: [['Intereses', 'Interest']],
}

const pairsOf = (key: string | null) => (language === 'en' && key !== null ? (INITIAL_NAMES[key] ?? []) : [])

/** The name to show. One the User gave, or changed, is theirs and stays as they wrote it. */
export const shownName = (key: string | null, name: string): string =>
  pairsOf(key).find(([spanish]) => spanish === name)?.[1] ?? name

/** The name to save: a translated one left as it was goes back as it is stored, so no edit renames it by accident. */
export const storedName = (key: string | null, name: string): string =>
  pairsOf(key).find(([, english]) => english === name)?.[0] ?? name
