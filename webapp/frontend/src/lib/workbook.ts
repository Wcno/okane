import type { Row } from 'write-excel-file/browser'
import { language, t } from '../i18n/t'

// A cell takes its format from what its column, or its row of a summary, is called.
const WHOLE_COLUMNS = [t('Mes'), t('Plazo en meses'), t('Movimientos')]
const WHOLE_CONCEPTS = [t('Movimientos'), t('Movimientos históricos'), t('Presupuestos excedidos')]
const MANY_DECIMALS = language === 'en' ? /units|price|average cost/i : /unidades|cantidad|precio|costo promedio/i

export interface ExcelSheet {
  name: string
  headers: string[]
  rows: (string | number | null)[][]
}

export function workbookSheets(sheets: ExcelSheet[]) {
  return sheets.map(({ name, headers, rows }) => {
    const header: Row = headers.map((value) => ({
      value,
      type: String,
      fontWeight: 'bold',
      color: '#FFFFFF',
      backgroundColor: '#135749',
    }))
    const data: Row[] = [header]
    const columns = headers.map((label) => ({ width: Math.max(16, label.length + 6) }))
    for (const row of rows) {
      data.push(
        row.map((value, i) => {
          if (value === null) return null
          columns[i].width = Math.min(56, Math.max(columns[i].width, String(value).length + 3))
          // User-provided text, including strings starting with '=', must never be formulas.
          if (typeof value === 'string') return { type: String, value }
          if (!Number.isFinite(value)) throw new Error('Invalid spreadsheet number')
          return {
            type: Number,
            value,
            format:
              WHOLE_COLUMNS.includes(headers[i]) || (headers[i] === t('Valor') && WHOLE_CONCEPTS.includes(String(row[0])))
                ? '0'
                : MANY_DECIMALS.test(headers[i])
                  ? '#,##0.00######'
                  : '#,##0.00',
          }
        }),
      )
    }
    return {
      sheet: name,
      columns,
      data,
      stickyRowsCount: 1,
      autoFilter: rows.length
        ? { from: { row: 1, column: 1 }, to: { row: data.length, column: headers.length } }
        : undefined,
    }
  })
}
