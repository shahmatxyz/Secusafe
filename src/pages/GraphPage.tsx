import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, CircleAlert, GitBranch, Network, RefreshCw } from 'lucide-react'
import { useAnalysis } from '../context/AnalysisContext'
import { DataRequired } from '../components/DataRequired'
import { GraphView } from '../components/GraphView'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { Panel } from '../components/ui/Panel'
import { Skeleton } from '../components/ui/Skeleton'
import type { GraphData } from '../types/analysis'

export function GraphPage() {
  const { analysis, getGraph, busy } = useAnalysis()
  const [searchParams, setSearchParams] = useSearchParams()
  const accounts = useMemo(() => analysis?.accounts ?? [], [analysis])
  const accountFromUrl = searchParams.get('account') || ''
  const focusAccount = accountFromUrl || accounts[0]?.accountId || ''
  const depth: 1 | 2 = searchParams.get('depth') === '1' ? 1 : 2
  const [graph, setGraph] = useState<GraphData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const updateParams = useCallback(
    (accountId: string, nextDepth: 1 | 2) => {
      const next = new URLSearchParams(searchParams)
      next.set('account', accountId)
      next.set('depth', String(nextDepth))
      setSearchParams(next)
    },
    [searchParams, setSearchParams],
  )

  useEffect(() => {
    if (accounts.length > 0 && !accountFromUrl) updateParams(accounts[0].accountId, depth)
  }, [accounts, accountFromUrl, depth, updateParams])

  useEffect(() => {
    if (!analysis || analysis.status !== 'ready' || !focusAccount) {
      setGraph(null)
      return
    }
    let active = true
    setLoading(true)
    setError(null)
    getGraph(focusAccount, depth)
      .then((result) => {
        if (active) setGraph(result)
      })
      .catch((graphError: unknown) => {
        if (active) setError(graphError instanceof Error ? graphError.message : 'Не удалось загрузить граф')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [analysis, focusAccount, depth, getGraph, reloadKey])

  if (!analysis || analysis.status === 'idle' || analysis.status === 'error') {
    return <DataRequired description="Загрузите анализ или включите демо, чтобы исследовать связи счетов." />
  }
  if (busy || analysis.status === 'uploading' || analysis.status === 'processing') {
    return <Panel title="Загрузка графа"><Skeleton className="h-[540px] w-full" /></Panel>
  }
  if (!analysis.accounts) return <DataRequired title="Счета не предоставлены" description="Для построения графа нужен список счетов из API." />

  const changeDepth = (nextDepth: 1 | 2) => updateParams(focusAccount, nextDepth)
  const changeAccount = (accountId: string) => updateParams(accountId, depth)

  return (
    <div className="page-enter space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">Исследование связей</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-primary">Граф связей</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-secondary">Узел — счёт, стрелка — направленный перевод. Выберите элемент, чтобы увидеть его детали.</p>
        </div>
        <Button variant="secondary" size="sm" disabled={loading || !focusAccount} onClick={() => setReloadKey((value) => value + 1)}>
          <RefreshCw size={14} className={loading ? 'motion-safe:animate-spin' : ''} /> Обновить граф
        </Button>
      </div>

      <Panel bodyClassName="p-4 sm:p-5">
        <div className="grid gap-4 md:grid-cols-[minmax(240px,1fr)_auto] md:items-end">
          <label className="block">
            <span className="mb-2 block text-xs font-medium text-secondary">Центральный счёт</span>
            <select value={focusAccount} onChange={(event) => changeAccount(event.target.value)} className="h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none" disabled={accounts.length === 0}>
              {accounts.length === 0 && <option value="">Счета не предоставлены</option>}
              {accounts.map((account) => <option key={account.accountId} value={account.accountId}>{account.accountId} · риск {account.riskScore}</option>)}
            </select>
          </label>
          <div>
            <span className="mb-2 block text-xs font-medium text-secondary">Глубина связей</span>
            <div className="inline-flex rounded-lg border border-line bg-canvas p-1" aria-label="Глубина связей">
              {([1, 2] as const).map((value) => (
                <button key={value} type="button" aria-pressed={depth === value} onClick={() => changeDepth(value)} className={`min-h-8 rounded-md px-4 text-xs font-semibold transition-colors ${depth === value ? 'bg-accent text-[#082B27]' : 'text-secondary hover:bg-raised hover:text-primary'}`}>
                  {value} {value === 1 ? 'шаг' : 'шага'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Panel>

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-risk-high/30 bg-risk-high/10 px-4 py-3 text-sm text-risk-high"><CircleAlert size={18} className="mt-0.5 shrink-0" /><div><p className="font-semibold">Не удалось загрузить граф</p><p className="mt-1 text-xs">{error}</p></div></div>
      )}

      {loading ? (
        <Panel title="Загрузка графа"><div className="grid gap-4 xl:grid-cols-[1fr_300px]"><Skeleton className="h-[540px] w-full" /><Skeleton className="h-64 w-full" /></div></Panel>
      ) : graph ? (
        <>
          <GraphView graph={graph} accounts={accounts} focusAccount={focusAccount} onFocusAccount={(accountId) => changeAccount(accountId)} />
          <Panel
            title="Цепочки переводов"
            description={analysis.source === 'demo' ? 'Вымышленные цепочки из тестового набора, если они попали в выбранный фрагмент.' : 'Цепочки возвращаются backend только при их наличии.'}
            action={graph.chains && graph.chains.length > 0 ? <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent"><GitBranch size={14} /> Подсвчены на графе</span> : undefined}
            bodyClassName="p-5"
          >
            {!graph.chains || graph.chains.length === 0 ? (
              <EmptyState icon={Network} title="Цепочки не предоставлены" description={analysis.source === 'demo' ? 'Для этого фрагмента в тестовом наборе нет выделенной цепочки.' : 'API не вернул найденные цепочки. Граф связей при этом остаётся доступен.'} />
            ) : (
              <div className="space-y-3">
                {graph.chains.map((chain) => (
                  <div key={chain.chainId} className="rounded-xl border border-accent/25 bg-accent/5 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-primary">{chain.title || chain.chainId}</p>
                      <span className="font-mono text-[11px] text-accent">{chain.chainId}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-secondary">
                      {chain.accountIds.map((accountId, index) => (
                        <span key={accountId} className="inline-flex items-center gap-2">
                          {index > 0 && <ArrowRight size={13} className="text-muted" />}
                          <Link to={`/accounts/${encodeURIComponent(accountId)}`} className="rounded-md bg-raised px-2 py-1 font-mono hover:text-accent">{accountId}</Link>
                        </span>
                      ))}
                    </div>
                    <p className="mt-3 text-[11px] text-muted">Операции: {chain.transactionIds.join(', ')}</p>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </>
      ) : (
        <Panel><EmptyState icon={Network} title="Выберите счёт" description="В списке счетов нет доступного узла для построения графа." /></Panel>
      )}
    </div>
  )
}
