import type { Row } from 'write-excel-file/browser'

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
              /^(Mes|Plazo en meses|Movimientos)$/.test(headers[i]) ||
              (headers[i] === 'Valor' &&
                /^(Movimientos|Movimientos históricos|Presupuestos excedidos)$/.test(String(row[0])))
                ? '0'
                : /unidades|cantidad|precio|costo promedio/i.test(headers[i])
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
