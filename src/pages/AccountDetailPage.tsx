import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ChevronRight, CircleAlert, Network, ShieldCheck, WalletCards } from 'lucide-react'
import { useAnalysis } from '../context/AnalysisContext'
import { DataRequired } from '../components/DataRequired'
import { TransactionTable } from '../components/TransactionTable'
import { EmptyState } from '../components/ui/EmptyState'
import { Panel } from '../components/ui/Panel'
import { RiskBadge } from '../components/ui/RiskBadge'
import { accountIncomingCount, accountOutgoingCount, transactionsForAccount } from '../utils/analysis'
import { formatNumber } from '../utils/format'

export function AccountDetailPage() {
  const { accountId } = useParams()
  const { analysis } = useAnalysis()

  if (!analysis || analysis.status === 'idle' || analysis.status === 'error') {
    return <DataRequired description="Откройте счёт после загрузки анализа или включения демо." />
  }
  const account = analysis.accounts?.find((item) => item.accountId === accountId)
  if (!account) {
    return (
      <Panel>
        <EmptyState icon={WalletCards} title="Счёт не найден" description="В текущем анализе нет счёта с таким идентификатором." action={<Link to="/accounts" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-raised px-4 py-2 text-sm font-semibold text-secondary hover:border-accent/50 hover:text-accent"><ArrowLeft size={15} /> К счетам</Link>} />
      </Panel>
    )
  }

  const embeddedTransactions = [
    ...(account.incomingTransactions ?? []),
    ...(account.outgoingTransactions ?? []),
  ]
  const hasEmbeddedTransactions =
    account.incomingTransactions != null || account.outgoingTransactions != null
  const relatedTransactions = hasEmbeddedTransactions
    ? Array.from(
        new Map(
          embeddedTransactions.map((transaction) => [transaction.transactionId, transaction] as const),
        ).values(),
      )
    : transactionsForAccount(analysis.transactions ?? [], account.accountId)
  const hasReasons = Boolean(account.reasons && account.reasons.length > 0)

  return (
    <div className="page-enter space-y-6">
      <nav className="flex flex-wrap items-center gap-2 text-xs text-muted" aria-label="Хлебные крошки">
        <Link to="/accounts" className="hover:text-accent">Счета</Link>
        <ChevronRight size={13} />
        <span className="break-all font-mono text-secondary">{account.accountId}</span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link to="/accounts" className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-accent"><ArrowLeft size={14} /> Все счета</Link>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="break-all font-mono text-xl font-semibold tracking-tight text-primary sm:text-2xl">{account.accountId}</h2>
            <RiskBadge level={account.riskLevel} score={account.riskScore} />
          </div>
          <p className="mt-2 text-sm text-secondary">Детали оценки и связанные операции</p>
        </div>
        <Link to={`/graph?account=${encodeURIComponent(account.accountId)}&depth=2`} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-accent bg-accent px-4 py-2 text-sm font-semibold text-[#082B27] hover:bg-[var(--accent-hover)]">
          <Network size={16} /> Посмотреть связи
        </Link>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,.9fr)]">
        <Panel title="Оценка счёта" bodyClassName="p-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted">Риск-скор счёта</p>
              <p className="mt-1 text-4xl font-semibold tracking-tight text-primary tabular-nums">{account.riskScore}<span className="ml-1 text-base font-normal text-muted">/ 100</span></p>
            </div>
            <RiskBadge level={account.riskLevel} showRange />
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-raised">
            <div className={`h-full rounded-full ${account.riskLevel === 'high' ? 'bg-risk-high' : account.riskLevel === 'medium' ? 'bg-risk-medium' : 'bg-risk-low'}`} style={{ width: `${account.riskScore}%` }} />
          </div>
          <div className="mt-6">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Причины оценки от API или демо-провайдера</h3>
            {hasReasons ? (
              <ul className="mt-3 space-y-3">
                {account.reasons?.map((reason, index) => (
                  <li key={`${reason}-${index}`} className="flex gap-2.5 rounded-lg border border-line bg-canvas/40 px-3 py-2.5 text-sm leading-5 text-secondary"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />{reason}</li>
                ))}
              </ul>
            ) : (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-line bg-canvas/40 px-3 py-3 text-sm leading-5 text-muted"><CircleAlert size={16} className="mt-0.5 shrink-0" />Объяснение для этой оценки пока недоступно</div>
            )}
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel title="Связанные операции" bodyClassName="p-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-line bg-canvas/40 p-4"><p className="text-[11px] text-muted">Входящие</p><p className="mt-2 text-2xl font-semibold text-primary tabular-nums">{formatNumber(accountIncomingCount(account))}</p></div>
              <div className="rounded-lg border border-line bg-canvas/40 p-4"><p className="text-[11px] text-muted">Исходящие</p><p className="mt-2 text-2xl font-semibold text-primary tabular-nums">{formatNumber(accountOutgoingCount(account))}</p></div>
            </div>
            <p className="mt-3 text-[11px] leading-5 text-muted">Если значение не предоставлено API, отображается «—».</p>
          </Panel>
          <Panel title="Приоритет проверки" bodyClassName="p-5">
            <div className="flex items-start gap-3"><ShieldCheck size={19} className="mt-0.5 shrink-0 text-accent" /><p className="text-sm leading-6 text-secondary">Оценка помогает выбрать счёт для проверки. Она не является доказательством мошенничества.</p></div>
            <p className="mt-3 text-xs text-muted">Найдено связанных операций в списке: <strong className="text-secondary">{relatedTransactions.length}</strong></p>
          </Panel>
        </div>
      </div>

      <Panel
        title="Связанные транзакции"
        description="Операции, где этот счёт указан отправителем или получателем"
        action={<Link to={`/graph?account=${encodeURIComponent(account.accountId)}`} className="inline-flex items-center gap-1 text-xs font-semibold text-accent">Граф связей <ArrowRight size={13} /></Link>}
        bodyClassName="p-0"
        className="overflow-hidden"
      >
        {relatedTransactions.length === 0 ? <EmptyState icon={WalletCards} title="Связанных операций нет" description="В полученном списке транзакций нет операций с этим счётом." /> : <TransactionTable transactions={relatedTransactions} />}
      </Panel>
    </div>
  )
}
