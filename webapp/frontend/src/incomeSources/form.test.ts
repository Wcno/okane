import { describe, expect, it } from 'vitest'
import { NAME_MAX_LENGTH, validateIncomeSource } from './form'

describe('validateIncomeSource', () => {
  it('collapses the spaces of the name', () => {
    expect(validateIncomeSource({ name: '  Alquiler   de cuarto ' })).toEqual({
      ok: true,
      value: { name: 'Alquiler de cuarto' },
    })
  })

  it('asks for a name of up to 40 characters', () => {
    expect(validateIncomeSource({ name: '   ' })).toMatchObject({ ok: false, errors: { name: [expect.any(String)] } })
    expect(validateIncomeSource({ name: 'x'.repeat(NAME_MAX_LENGTH + 1) })).toMatchObject({ ok: false })
    expect(validateIncomeSource({ name: 'x'.repeat(NAME_MAX_LENGTH) })).toMatchObject({ ok: true })
  })
})
