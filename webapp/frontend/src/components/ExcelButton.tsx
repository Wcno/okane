import { Download } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSessionEnd } from '../lib/useSessionEnd'
import { SessionEndedError } from '../lib/http'
import { smallSecondaryButtonClassName } from './buttons'
import { workbookSheets, type ExcelSheet } from '../lib/workbook'
import { t } from '../i18n/t'
export type { ExcelSheet } from '../lib/workbook'

export function ExcelButton({
  filename,
  sheets,
}: {
  filename: string
  sheets: () => ExcelSheet[] | Promise<ExcelSheet[]>
}) {
  const endSession = useSessionEnd()
  const [status, setStatus] = useState<'idle' | 'busy' | 'error'>('idle')
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  async function download() {
    setStatus('busy')
    try {
      const [{ default: write }, results] = await Promise.all([import('write-excel-file/browser'), sheets()])
      if (!mounted.current) return
      const blob = await write(workbookSheets(results)).toBlob()
      if (!mounted.current) return
      const link = document.createElement('a')
      link.download = filename + '.xlsx'
      link.href = URL.createObjectURL(blob)
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      setStatus('idle')
    } catch (error) {
      if (!mounted.current) return
      if (error instanceof SessionEndedError) endSession(error)
      setStatus('error')
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={status === 'busy'}
        className={smallSecondaryButtonClassName}
        onClick={download}
      >
        <Download size={16} aria-hidden="true" />
        {status === 'busy' ? t('Preparando Excel…') : t('Exportar a Excel')}
      </button>
      {status === 'error' && (
        <span role="alert" className="text-sm text-critical">
          {t('No se pudo generar el archivo. Vuelve a intentarlo.')}
        </span>
      )}
    </div>
  )
}
