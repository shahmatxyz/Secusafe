import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Network, Search, SearchX, WalletCards } from 'lucide-react'
import { useAnalysis } from '../context/AnalysisContext'
import { DataRequired } from '../components/DataRequired'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { Panel } from '../components/ui/Panel'
import { RiskBadge } from '../components/ui/RiskBadge'
import { TableSkeleton } from '../components/ui/Skeleton'
import type { Account } from '../types/analysis'
import { accountIncomingCount, accountOutgoingCount } from '../utils/analysis'
import { formatNumber } from '../utils/format'

function accountPath(accountId: string): string {
  return `/accounts/${encodeURIComponent(accountId)}`
}

function AccountRows({ accounts }: { accounts: Account[] }) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead>
            <tr className="border-b border-line bg-canvas/30 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
              <th className="px-5 py-3">Идентификатор счёта</th>
              <th className="px-4 py-3 text-right">Входящие</th>
              <th className="px-4 py-3 text-right">Исходящие</th>
              <th className="px-4 py-3 text-right">Риск-скор</th>
              <th className="px-4 py-3">Уровень</th>
              <th className="px-5 py-3 text-right">Действия</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {accounts.map((account) => (
              <tr key={account.accountId} className="hover:bg-raised/45">
                <td className="px-5 py-4"><Link to={accountPath(account.accountId)} className="font-mono text-xs font-semibold text-accent hover:text-[var(--accent-hover)]">{account.accountId}</Link></td>
                <td className="px-4 py-4 text-right text-xs text-secondary tabular-nums">{formatNumber(accountIncomingCount(account))}</td>
                <td className="px-4 py-4 text-right text-xs text-secondary tabular-nums">{formatNumber(accountOutgoingCount(account))}</td>
                <td className="px-4 py-4 text-right text-sm font-semibold text-primary tabular-nums">{account.riskScore}</td>
                <td className="px-4 py-4"><RiskBadge level={account.riskLevel} /></td>
                <td className="px-5 py-4">
                  <div className="flex justify-end gap-3">
                    <Link to={accountPath(account.accountId)} className="inline-flex items-center gap-1 text-xs font-semibold text-accent">Детали <ArrowRight size={13} /></Link>
                    <Link to={`/graph?account=${encodeURIComponent(account.accountId)}`} className="inline-flex items-center gap-1 text-xs text-secondary hover:text-accent"><Network size={13} /> Граф</Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="divide-y divide-line/70 md:hidden">
        {accounts.map((account) => (
          <article key={account.accountId} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <Link to={accountPath(account.accountId)} className="break-all font-mono text-xs font-semibold text-accent">{account.accountId}</Link>
              <RiskBadge level={account.riskLevel} score={account.riskScore} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg bg-canvas/50 p-3"><p className="text-muted">Входящие</p><p className="mt-1 font-semibold text-primary">{formatNumber(accountIncomingCount(account))}</p></div>
              <div className="rounded-lg bg-canvas/50 p-3"><p className="text-muted">Исходящие</p><p className="mt-1 font-semibold text-primary">{formatNumber(accountOutgoingCount(account))}</p></div>
            </div>
            <div className="mt-4 flex gap-4">
              <Link to={accountPath(account.accountId)} className="text-xs font-semibold text-accent">Детали счёта</Link>
              <Link to={`/graph?account=${encodeURIComponent(account.accountId)}`} className="inline-flex items-center gap-1 text-xs text-secondary"><Network size={13} /> Граф связей</Link>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}

export function AccountsPage() {
  const { analysis, busy } = useAnalysis()
  const [search, setSearch] = useState('')
  const accounts = useMemo(() => analysis?.accounts ?? [], [analysis])
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('ru-RU')
    return accounts
      .filter((account) => !query || account.accountId.toLocaleLowerCase('ru-RU').includes(query))
      .sort((a, b) => b.riskScore - a.riskScore || a.accountId.localeCompare(b.accountId))
  }, [accounts, search])

  if (!analysis || analysis.status === 'idle' || analysis.status === 'error') {
    return <DataRequired description="Загрузите анализ или включите демо, чтобы увидеть оценки счетов." />
  }
  if (busy || analysis.status === 'uploading' || analysis.status === 'processing') {
    return <Panel title="Загрузка счетов"><TableSkeleton rows={6} /></Panel>
  }
  if (!analysis.accounts) return <DataRequired title="Счета не предоставлены" description="API не вернул список оценённых счетов." />

  return (
    <div className="page-enter space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">Оценки счетов</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-primary">Счета</h2>
        <p className="mt-2 text-sm text-secondary">Список и причины формируются анализом, а не фронтендом.</p>
      </div>

      <Panel bodyClassName="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="relative block w-full max-w-md">
            <span className="sr-only">Поиск счёта</span>
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Идентификатор счёта" className="h-10 w-full rounded-lg border border-line bg-canvas pl-9 pr-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none" />
          </label>
          <span className="text-xs text-muted">Найдено: <strong className="font-semibold text-secondary">{filtered.length}</strong> из {accounts.length}</span>
        </div>
      </Panel>

      <Panel bodyClassName="p-0" className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState icon={search ? SearchX : WalletCards} title={search ? 'Счёт не найден' : 'Счетов нет'} description={search ? 'Измените поисковый запрос.' : 'API не вернул оценённые счета для этого анализа.'} action={search ? <Button variant="secondary" onClick={() => setSearch('')}>Очистить поиск</Button> : undefined} />
        ) : <AccountRows accounts={filtered} />}
      </Panel>
      <p className="text-[11px] leading-5 text-muted">Знак «—» означает, что backend не предоставил это значение.</p>
    </div>
  )
}
