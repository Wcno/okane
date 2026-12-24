import { describe, expect, it } from 'vitest'
import { en } from './en'
import { serverMessages, translateServerMessage } from './enServer'

const files = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}', '!../i18n/**', '!../test/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
})
const sources = Object.entries(files)

const TEXT_CALL = /\btx?\(\s*'((?:[^'\\]|\\.)*)'/g
const ANY_CALL = /\btx?\(\s*(?=\S)(?!')/
const holes = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(([hole]) => hole).sort()

const texts = new Set(sources.flatMap(([, source]) => [...source.matchAll(TEXT_CALL)].map(([, text]) => text)))

describe('the texts of the interface', () => {
  it('reads the sources', () => {
    expect(texts.size).toBeGreaterThan(900)
  })

  it('has every text in English', () => {
    expect([...texts].filter((text) => !Object.hasOwn(en, text))).toEqual([])
  })

  it('keeps no English for a text that is gone', () => {
    expect(Object.keys(en).filter((text) => !texts.has(text))).toEqual([])
  })

  it('writes every text in place, where this test can find it', () => {
    expect(sources.filter(([, source]) => ANY_CALL.test(source)).map(([path]) => path)).toEqual([])
  })

  it('leaves no Spanish outside t', () => {
    const left = sources.flatMap(([path, source]) => {
      const code = source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|\s)\/\/.*$/gm, '')
        .replace(TEXT_CALL, '')
      return code
        .split('\n')
        .filter((line) => /[áéíóúñÁÉÍÓÚÑ¿¡«»]/.test(line))
        .map((line) => `${path}: ${line.trim()}`)
    })
    expect(left).toEqual([])
  })

  it('keeps the values of each text', () => {
    const all = Object.entries({ ...en, ...serverMessages })
    expect(all.filter(([spanish, english]) => holes(english).join() !== holes(spanish).join())).toEqual([])
  })
})

describe('what the server answers', () => {
  it('translates a message as it is written', () => {
    expect(translateServerMessage('Elige una de tus Cuentas.')).toBe('Choose one of your accounts.')
  })

  it('keeps what the server filled in', () => {
    expect(translateServerMessage('No puedes vender 3 unidades: la Posición tiene 2.5.')).toBe(
      'You cannot sell 3 units: the position has 2.5.',
    )
    expect(
      translateServerMessage('La fecha no puede ser anterior al inicio del registro de la Cuenta Ahorro (plazo) (2026-11-01).'),
    ).toBe('The date cannot be before the start of the records of the account Ahorro (plazo) (2026-11-01).')
  })

  it('tells one it does not know', () => {
    expect(translateServerMessage('Un mensaje nuevo.')).toBeUndefined()
  })
})
