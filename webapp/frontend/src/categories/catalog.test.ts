import { CarFront, Dumbbell, PawPrint } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import { categoryById, categoryByName, findCategory, isOffered, setCatalog } from './catalog'
import { initialCatalog } from '../test/initialCatalog'

const gym = { id: 17, name: 'Gimnasio', key: null, icon: 'dumbbell', hasRecords: false, archivedAt: null }

describe('catalog', () => {
  it('names a Category by id with its icon and the hue of its key', () => {
    expect(categoryById(3)).toMatchObject({ name: 'Transporte', icon: CarFront, tone: 'var(--cat-3)' })
    expect(categoryById(11)).toMatchObject({ name: 'Mascotas', icon: PawPrint, tone: 'var(--cat-0)' })
  })

  it('draws an own Category with its chosen icon and the neutral hue', () => {
    setCatalog([...initialCatalog, gym])

    expect(categoryById(17)).toMatchObject({ name: 'Gimnasio', icon: Dumbbell, tone: 'var(--cat-0)' })
    expect(categoryByName('Gimnasio').id).toBe(17)
  })

  it('keeps an archived Category named for history but does not offer it', () => {
    const archived = { ...gym, archivedAt: '2026-11-16T10:00:00Z' }
    setCatalog([...initialCatalog, archived])

    expect(categoryById(17).name).toBe('Gimnasio')
    expect(findCategory(17) && isOffered(findCategory(17)!)).toBe(false)
  })

  it('draws a Category it does not know in the neutral hue', () => {
    expect(categoryById(77)).toMatchObject({ id: 77, tone: 'var(--cat-0)' })
  })
})
