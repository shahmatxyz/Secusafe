import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, FilterX, Search, SearchX, SlidersHorizontal } from 'lucide-react'
import { useAnalysis } from '../context/AnalysisContext'
import { DataRequired } from '../components/DataRequired'
import { TransactionTable } from '../components/TransactionTable'
import { ResultsExportButton } from '../components/ResultsExportButton'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { Panel } from '../components/ui/Panel'
import { TableSkeleton } from '../components/ui/Skeleton'
import { RISK_LEVELS, type RiskLevel } from '../types/analysis'
import { RISK_LABELS } from '../utils/format'

type SortMode = 'risk-desc' | 'risk-asc' | 'date-desc' | 'date-asc'
type LevelFilter = 'all' | RiskLevel

const PAGE_SIZE = 8

export function TransactionsPage() {
  const { analysis, busy } = useAnalysis()
  const [search, setSearch] = useState('')
  const [level, setLevel] = useState<LevelFilter>('all')
  const [sort, setSort] = useState<SortMode>('risk-desc')
  const [page, setPage] = useState(1)

  const transactions = useMemo(() => analysis?.transactions ?? [], [analysis])
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('ru-RU')
    return transactions
      .filter((transaction) => {
        const matchesQuery =
          !query ||
          transaction.transactionId.toLocaleLowerCase('ru-RU').includes(query) ||
          transaction.senderAccount.toLocaleLowerCase('ru-RU').includes(query) ||
          transaction.receiverAccount.toLocaleLowerCase('ru-RU').includes(query)
        return matchesQuery && (level === 'all' || transaction.riskLevel === level)
      })
      .sort((a, b) => {
        if (sort === 'risk-asc') return a.riskScore - b.riskScore
        if (sort === 'date-asc') return a.timestamp.localeCompare(b.timestamp)
        if (sort === 'date-desc') return b.timestamp.localeCompare(a.timestamp)
        return b.riskScore - a.riskScore
      })
  }, [transactions, search, level, sort])

  useEffect(() => setPage(1), [search, level, sort])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  useEffect(() => {
    if (page > pageCount) setPage(pageCount)
  }, [page, pageCount])
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const hasFilters = search !== '' || level !== 'all' || sort !== 'risk-desc'

  const resetFilters = () => {
    setSearch('')
    setLevel('all')
    setSort('risk-desc')
    setPage(1)
  }

  if (!analysis || analysis.status === 'idle' || analysis.status === 'error') {
    return <DataRequired description="Загрузите анализ через API или включите демонстрационный режим, чтобы увидеть операции." />
  }
  if (busy || analysis.status === 'uploading' || analysis.status === 'processing') {
    return <Panel title="Загрузка транзакций"><TableSkeleton rows={7} /></Panel>
  }
  if (!analysis.transactions) {
    return <DataRequired title="Операции не предоставлены" description="API не вернул список транзакций для этого анализа." />
  }

  return (
    <div className="page-enter space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">Журнал операций</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-primary">Транзакции</h2>
          <p className="mt-2 text-sm text-secondary">По умолчанию сначала операции с наибольшим риск-скором.</p>
        </div>
        <ResultsExportButton />
        {analysis.source === 'demo' && <p className="w-full text-[11px] text-muted sm:hidden">Экспорт results.csv отключён в демо.</p>}
      </div>

      <Panel bodyClassName="p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_180px_190px_auto]">
          <label className="relative block">
            <span className="sr-only">Поиск по ID и счету</span>
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="ID операции или счёт"
              className="h-10 w-full rounded-lg border border-line bg-canvas pl-9 pr-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </label>
          <label>
            <span className="sr-only">Уровень риска</span>
            <select
              value={level}
              onChange={(event) => setLevel(event.target.value as LevelFilter)}
              className="h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none"
            >
              <option value="all">Все уровни риска</option>
              {RISK_LEVELS.map((item) => <option key={item} value={item}>{RISK_LABELS[item]}</option>)}
            </select>
          </label>
          <label>
            <span className="sr-only">Сортировка</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortMode)}
              className="h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none"
            >
              <option value="risk-desc">Риск: по убыванию</option>
              <option value="risk-asc">Риск: по возрастанию</option>
              <option value="date-desc">Дата: сначала новые</option>
              <option value="date-asc">Дата: сначала старые</option>
            </select>
          </label>
          <Button variant="ghost" size="md" disabled={!hasFilters} onClick={resetFilters} title="Сбросить фильтры">
            <FilterX size={16} /> <span className="hidden lg:inline">Сбросить</span>
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-4 text-xs text-muted">
          <span className="inline-flex items-center gap-2"><SlidersHorizontal size={14} /> Найдено: <strong className="font-semibold text-secondary">{filtered.length}</strong> из {transactions.length}</span>
          <span>Суммы показаны в тенге (₸)</span>
        </div>
      </Panel>

      <Panel bodyClassName="p-0" className="overflow-hidden">
        {visible.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="Ничего не найдено"
            description="Попробуйте изменить поисковый запрос или сбросить фильтры."
            action={<Button variant="secondary" onClick={resetFilters}><FilterX size={15} /> Сбросить фильтры</Button>}
          />
        ) : (
          <TransactionTable transactions={visible} />
        )}
        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-5">
            <p className="text-xs text-muted">
              Показано {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} из {filtered.length}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" disabled={page === 1} onClick={() => setPage((value) => Math.max(1, value - 1))} aria-label="Предыдущая страница">
                <ChevronLeft size={16} />
              </Button>
              <span className="px-2 text-xs text-secondary">Страница {page} из {pageCount}</span>
              <Button variant="ghost" size="sm" disabled={page === pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))} aria-label="Следующая страница">
                <ChevronRight size={16} />
              </Button>
            </div>
          </div>
        )}
      </Panel>
    </div>
  )
}
