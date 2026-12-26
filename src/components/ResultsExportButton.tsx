import { useState } from 'react'
import { Download } from 'lucide-react'
import { useAnalysis } from '../context/AnalysisContext'
import { Button } from './ui/Button'

export function ResultsExportButton({ showHint = true }: { showHint?: boolean }) {
  const { analysis, downloadResults } = useAnalysis()
  const [error, setError] = useState<string | null>(null)
  const enabled = analysis?.source === 'api' && analysis.status === 'ready'
  const hint = analysis?.source === 'demo'
    ? 'В демо-режиме экспорт отключён: нужен реальный анализ через backend.'
    : 'Доступен только после успешного реального анализа через API.'

  const download = async () => {
    setError(null)
    try {
      await downloadResults()
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : 'Не удалось скачать results.csv')
    }
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <Button variant="secondary" size="sm" disabled={!enabled} onClick={() => void download()} title={hint}>
        <Download size={15} aria-hidden="true" />
        Скачать results.csv
      </Button>
      {showHint && !enabled && <p className="max-w-xs text-[11px] leading-4 text-muted">{hint}</p>}
      {error && <p role="alert" className="max-w-xs text-[11px] text-risk-high">{error}</p>}
    </div>
  )
}
