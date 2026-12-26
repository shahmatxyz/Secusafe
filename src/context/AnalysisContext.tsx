import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { ApiError, apiAnalysisService, demoAnalysisService } from '../services'
import { DEMO_ANALYSIS_ID } from '../services/demoData'
import type {
  Analysis,
  AnalysisService,
  GraphData,
} from '../types/analysis'
import { summarizeAnalysis } from '../utils/analysis'

type Mode = 'idle' | 'demo' | 'api'
type ConnectionState = 'idle' | 'connecting' | 'connected' | 'error'

interface AnalysisContextValue {
  analysis: Analysis | null
  mode: Mode
  connection: ConnectionState
  busy: boolean
  error: string | null
  uploadCsv: (file: File) => Promise<void>
  enterDemo: () => Promise<void>
  exitDemo: () => void
  reload: () => Promise<void>
  getGraph: (accountId: string, depth: 1 | 2) => Promise<GraphData>
  downloadResults: () => Promise<void>
}

const AnalysisContext = createContext<AnalysisContextValue | null>(null)

function pendingAnalysis(fileName: string, status: Analysis['status']): Analysis {
  return {
    analysisId: '',
    status,
    source: 'api',
    fileName,
    summary: null,
    transactions: null,
    accounts: null,
    error: null,
    validationErrors: [],
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError && (error.status === 0 || error.status === 404 || error.status === 503)) {
    return 'Сервер анализа пока не подключён. Проверьте VITE_API_BASE_URL или прокси /api.'
  }
  if (error instanceof Error) return error.message
  return 'Не удалось выполнить запрос к серверу анализа'
}

async function hydrateApiAnalysis(
  service: AnalysisService,
  current: Analysis,
): Promise<Analysis> {
  if (current.status !== 'ready') return current
  const [transactions, accounts] = await Promise.all([
    service.getTransactions(current.analysisId),
    service.getAccounts(current.analysisId),
  ])
  return {
    ...current,
    transactions,
    accounts,
    // If an older backend omits summary, aggregate only the supplied rows.
    summary: current.summary ?? summarizeAnalysis(transactions, accounts),
  }
}

async function waitForApiAnalysis(analysisId: string): Promise<Analysis> {
  let current = await apiAnalysisService.getAnalysis(analysisId)
  // No progress percentage is inferred: the server owns the analysis state.
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (current.status === 'ready') {
      return hydrateApiAnalysis(apiAnalysisService, current)
    }
    if (current.status === 'error') {
      throw new ApiError(current.error || 'Анализ завершился с ошибкой')
    }
    await new Promise((resolve) => window.setTimeout(resolve, 1500))
    current = await apiAnalysisService.getAnalysis(analysisId)
  }
  throw new Error('Анализ ещё выполняется. Обновите страницу позже.')
}

export function AnalysisProvider({ children }: { children: ReactNode }) {
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [mode, setMode] = useState<Mode>('idle')
  const [connection, setConnection] = useState<ConnectionState>('idle')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const uploadCsv = useCallback(
    async (file: File) => {
      if (mode === 'demo') {
        setError('В демо-режиме загрузка CSV недоступна. Сначала выйдите из демо.')
        return
      }
      if (!file.name.toLowerCase().endsWith('.csv')) {
        setError('Выберите файл с расширением .csv')
        return
      }
      if (file.size === 0) {
        setError('Выбранный файл пуст')
        return
      }

      setMode('api')
      setBusy(true)
      setError(null)
      setConnection('connecting')
      setAnalysis(pendingAnalysis(file.name, 'uploading'))

      try {
        const created = await apiAnalysisService.uploadCsv(file)
        setAnalysis(created)
        if (created.status === 'error') {
          throw new ApiError(created.error || 'Сервер отклонил файл')
        }
        const completed =
          created.status === 'ready'
            ? await hydrateApiAnalysis(apiAnalysisService, created)
            : await waitForApiAnalysis(created.analysisId)
        setAnalysis(completed)
        setConnection('connected')
      } catch (uploadError) {
        const message = errorMessage(uploadError)
        setError(message)
        setConnection('error')
        setAnalysis((current) =>
          current
            ? { ...current, status: 'error', error: message }
            : { ...pendingAnalysis(file.name, 'error'), error: message },
        )
      } finally {
        setBusy(false)
      }
    },
    [mode],
  )

  const enterDemo = useCallback(async () => {
    setMode('demo')
    setAnalysis(null)
    setBusy(true)
    setError(null)
    setConnection('idle')
    try {
      const demo = await demoAnalysisService.getAnalysis(DEMO_ANALYSIS_ID)
      setAnalysis(demo)
    } catch (demoError) {
      setError(errorMessage(demoError))
    } finally {
      setBusy(false)
    }
  }, [])

  const exitDemo = useCallback(() => {
    setMode('idle')
    setAnalysis(null)
    setConnection('idle')
    setError(null)
    setBusy(false)
  }, [])

  const reload = useCallback(async () => {
    if (!analysis) return
    if (analysis.source === 'demo') {
      await enterDemo()
      return
    }
    if (!analysis.analysisId) return

    setBusy(true)
    setError(null)
    setConnection('connecting')
    try {
      const current = await apiAnalysisService.getAnalysis(analysis.analysisId)
      const completed =
        current.status === 'ready'
          ? await hydrateApiAnalysis(apiAnalysisService, current)
          : current.status === 'error'
            ? current
            : await waitForApiAnalysis(analysis.analysisId)
      setAnalysis(completed)
      setConnection(completed.status === 'error' ? 'error' : 'connected')
      if (completed.status === 'error') setError(completed.error || 'Анализ завершился с ошибкой')
    } catch (reloadError) {
      const message = errorMessage(reloadError)
      setError(message)
      setConnection('error')
    } finally {
      setBusy(false)
    }
  }, [analysis, enterDemo])

  const getGraph = useCallback(
    async (accountId: string, depth: 1 | 2): Promise<GraphData> => {
      if (!analysis || analysis.status !== 'ready') {
        throw new Error('Сначала загрузите результаты анализа')
      }
      const service = mode === 'demo' ? demoAnalysisService : apiAnalysisService
      return service.getGraph(analysis.analysisId, accountId, depth)
    },
    [analysis, mode],
  )

  const downloadResults = useCallback(async () => {
    if (!analysis || analysis.source !== 'api' || analysis.status !== 'ready') {
      throw new Error('Экспорт results.csv доступен только после реального анализа через API')
    }
    const blob = await apiAnalysisService.getResultsCsv(analysis.analysisId)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'results.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }, [analysis])

  const value = useMemo<AnalysisContextValue>(
    () => ({
      analysis,
      mode,
      connection,
      busy,
      error,
      uploadCsv,
      enterDemo,
      exitDemo,
      reload,
      getGraph,
      downloadResults,
    }),
    [
      analysis,
      mode,
      connection,
      busy,
      error,
      uploadCsv,
      enterDemo,
      exitDemo,
      reload,
      getGraph,
      downloadResults,
    ],
  )

  return <AnalysisContext.Provider value={value}>{children}</AnalysisContext.Provider>
}

export function useAnalysis(): AnalysisContextValue {
  const context = useContext(AnalysisContext)
  if (!context) throw new Error('useAnalysis must be used inside AnalysisProvider')
  return context
}
