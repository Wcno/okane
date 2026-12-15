import { afterEach, describe, expect, it, vi } from 'vitest'
import { NotFoundError } from '../lib/http'
import { createIncomeSource, deleteIncomeSource, getIncomeSource, listIncomeSources, renameIncomeSource } from './api'

function json(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const received = { id: 4, name: 'Salario', key: 'salary', has_records: true, archived_at: null, month_total: '1000.00' }
const source = { id: 4, name: 'Salario', key: 'salary', hasRecords: true, archivedAt: null, monthTotal: '1000.00' }

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('income sources api', () => {
  it('lists the Sources of a month with the unassigned row and the total', async () => {
    const fetch = vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(json(200, { month: '2026-11', results: [received], unassigned_total: '20.00', total: '1020.00' })),
      )
    vi.stubGlobal('fetch', fetch)

    await expect(listIncomeSources('2026-11')).resolves.toEqual({
      month: '2026-11',
      sources: [source],
      unassignedTotal: '20.00',
      total: '1020.00',
    })
    await listIncomeSources()
    expect(fetch.mock.calls.map(([path]) => path)).toEqual(['/api/income-sources?month=2026-11', '/api/income-sources'])
  })

  it('reads one Source and says when it is gone', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(json(200, received)).mockResolvedValueOnce(json(404)))

    expect(await getIncomeSource(4)).toEqual(source)
    await expect(getIncomeSource(4)).rejects.toBeInstanceOf(NotFoundError)
  })

  it('creates, renames and deletes with the CSRF token', async () => {
    const fetch = vi.fn().mockImplementation(() => Promise.resolve(json(200, received)))
    vi.stubGlobal('fetch', fetch)

    await createIncomeSource({ name: 'Salario' }, 'token')
    await renameIncomeSource(4, { name: 'Sueldo' }, 'token')
    await deleteIncomeSource(4, 'token')

    expect(fetch.mock.calls.map(([path, init]) => [init.method, path, init.headers['X-CSRFToken']])).toEqual([
      ['POST', '/api/income-sources', 'token'],
      ['PUT', '/api/income-sources/4', 'token'],
      ['DELETE', '/api/income-sources/4', 'token'],
    ])
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ name: 'Sueldo' })
  })

  it('tells a deletion from an archive', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response(null, { status: 204 }))
        .mockResolvedValueOnce(json(200, { ...received, archived_at: '2026-11-16T10:00:00Z' })),
    )

    await expect(deleteIncomeSource(4, 'token')).resolves.toEqual({ ok: true, value: { result: 'deleted' } })
    await expect(deleteIncomeSource(4, 'token')).resolves.toEqual({
      ok: true,
      value: { result: 'archived', source: { ...source, archivedAt: '2026-11-16T10:00:00Z' } },
    })
  })

  it('maps a repeated name to the name field', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(400, { errors: { name: ['Ya tienes una Fuente con ese nombre.'] } })))

    await expect(createIncomeSource({ name: 'salario' }, 'token')).resolves.toEqual({
      ok: false,
      sessionEnded: false,
      errors: { name: ['Ya tienes una Fuente con ese nombre.'] },
    })
  })
})
