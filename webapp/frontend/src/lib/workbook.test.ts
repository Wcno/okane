import { expect, test } from 'vitest'
import write from 'write-excel-file/browser'
import { workbookSheets } from './workbook'

test('the browser writer can serialize multiple sheets including untrusted text and empty data', async () => {
  const sheets = workbookSheets([
    { name: 'Movimientos', headers: ['Descripción', 'Movimientos', 'Total'], rows: [['=2+2', 2, 10]] },
    { name: 'Transacciones', headers: ['Fecha'], rows: [] },
  ])
  expect(sheets[0].autoFilter).toEqual({ from: { row: 1, column: 1 }, to: { row: 2, column: 3 } })
  expect(sheets[0].data[1]).toMatchObject([
    { type: String, value: '=2+2' },
    { type: Number, format: '0' },
    { type: Number, format: '#,##0.00' },
  ])
  expect(sheets[1].autoFilter).toBeUndefined()
  const blob = await write(sheets).toBlob()
  expect(blob.size).toBeGreaterThan(0)
})
