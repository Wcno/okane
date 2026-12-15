import { CarFront, PawPrint, Tag } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import { CATEGORY_ICONS, DEFAULT_ICON, iconBySlug } from './icons'
// The list api-service accepts; both must offer the same icons.
import backendIcons from '../../../../api-service/categories/icons.py?raw'

describe('category icons', () => {
  it('draws each slug with its icon and anything unknown with the tag', () => {
    expect(iconBySlug('car')).toBe(CarFront)
    expect(iconBySlug('paw-print')).toBe(PawPrint)
    expect([iconBySlug('rocket'), iconBySlug(null)]).toEqual([Tag, Tag])
  })

  it('offers each slug and each Spanish name once', () => {
    const slugs = CATEGORY_ICONS.map((option) => option.slug)
    const labels = CATEGORY_ICONS.map((option) => option.label)

    expect(new Set(slugs).size).toBe(slugs.length)
    expect(new Set(labels).size).toBe(labels.length)
    expect(slugs.length).toBeGreaterThanOrEqual(40)
  })

  it('offers exactly the icons api-service accepts, with the same default', () => {
    const accepted = [...backendIcons.split('ICONS = (')[1].matchAll(/"([a-z-]+)"/g)].map((match) => match[1])

    expect(CATEGORY_ICONS.map((option) => option.slug)).toEqual(accepted)
    expect(backendIcons).toContain(`DEFAULT_ICON = "${DEFAULT_ICON}"`)
  })
})
