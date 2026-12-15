import type { Category } from '../categories/api'

/** The initial catalog as a User gets it, for tests that read names by id (ids here are arbitrary). */
export const initialCatalog: Category[] = [
  ['housing', 'Vivienda', 'house'],
  ['food', 'Alimentación', 'utensils'],
  ['transport', 'Transporte', 'car'],
  ['utilities', 'Servicios', 'zap'],
  ['health', 'Salud', 'heart-pulse'],
  ['entertainment', 'Entretenimiento', 'clapperboard'],
  ['education', 'Educación', 'graduation-cap'],
  ['other', 'Otros', 'shapes'],
  ['shopping', 'Compras', 'shopping-bag'],
  ['clothing', 'Ropa', 'shirt'],
  ['pets', 'Mascotas', 'paw-print'],
  ['travel', 'Viajes', 'plane'],
  ['beauty', 'Belleza', 'sparkles'],
  ['subscriptions', 'Suscripciones', 'tv'],
  ['gifts', 'Regalos', 'gift'],
  ['insurance', 'Seguros', 'shield-check'],
].map(([key, name, icon], index) => ({ id: index + 1, name, key, icon, hasRecords: false, archivedAt: null }))
