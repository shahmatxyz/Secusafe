import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  CircleAlert,
  FileSearch,
  Network,
  ShieldCheck,
  WalletCards,
} from 'lucide-react'
import { useAnalysis } from '../context/AnalysisContext'
import { DataRequired } from '../components/DataRequired'
import { EmptyState } from '../components/ui/EmptyState'
import { Panel } from '../components/ui/Panel'
import { RiskBadge } from '../components/ui/RiskBadge'
import { formatDate, formatMoney, formatNumber } from '../utils/format'

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-line/70 py-3 last:border-0">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1.5 break-words text-sm text-primary">{value}</dd>
    </div>
  )
}

export function TransactionDetailPage() {
  const { transactionId } = useParams()
  const { analysis } = useAnalysis()

  if (!analysis || analysis.status === 'idle' || analysis.status === 'error') {
    return <DataRequired description="Откройте операцию после загрузки анализа или включения демо." />
  }
  const transaction = analysis.transactions?.find((item) => item.transactionId === transactionId)
  if (!transaction) {
    return (
      <Panel>
        <EmptyState
          icon={FileSearch}
          title="Операция не найдена"
          description="В текущем анализе нет операции с таким идентификатором."
          action={<Link to="/transactions" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-raised px-4 py-2 text-sm font-semibold text-secondary hover:border-accent/50 hover:text-accent"><ArrowLeft size={15} /> К транзакциям</Link>}
        />
      </Panel>
    )
  }

  const sender = analysis.accounts?.find((account) => account.accountId === transaction.senderAccount)
  const receiver = analysis.accounts?.find((account) => account.accountId === transaction.receiverAccount)
  const hasReasons = Boolean(transaction.reasons && transaction.reasons.length > 0)

  return (
    <div className="page-enter space-y-6">
      <nav className="flex flex-wrap items-center gap-2 text-xs text-muted" aria-label="Хлебные крошки">
        <Link to="/transactions" className="hover:text-accent">Транзакции</Link>
        <ChevronRight size={13} />
        <span className="font-mono text-secondary">{transaction.transactionId}</span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link to="/transactions" className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-accent">
            <ArrowLeft size={14} /> Все транзакции
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-mono text-xl font-semibold tracking-tight text-primary sm:text-2xl">{transaction.transactionId}</h2>
            <RiskBadge level={transaction.riskLevel} score={transaction.riskScore} />
          </div>
          <p className="mt-2 text-sm text-secondary">{formatDate(transaction.timestamp)}</p>
        </div>
        <div className="rounded-xl border border-line bg-surface px-5 py-4 text-right">
          <p className="text-[11px] uppercase tracking-wide text-muted">Сумма операции</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-primary tabular-nums">{formatMoney(transaction.amount)}</p>
        </div>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,.9fr)]">
        <Panel title="Параметры операции" description="Данные операции из текущего анализа" bodyClassName="px-5 py-2">
          <dl>
            <DetailItem label="Отправитель" value={transaction.senderAccount} />
            <DetailItem label="Получатель" value={transaction.receiverAccount} />
            <DetailItem label="Дата и время" value={formatDate(transaction.timestamp)} />
            <DetailItem label="Канал" value={transaction.channel || '—'} />
            <DetailItem label="Город" value={transaction.city || '—'} />
            <DetailItem label="Возраст счёта отправителя" value={transaction.senderAccountAgeDays === null ? '—' : `${formatNumber(transaction.senderAccountAgeDays)} дней`} />
          </dl>
          <div className="flex flex-wrap gap-2 border-t border-line py-4">
            <Link to={`/accounts/${encodeURIComponent(transaction.senderAccount)}`} className="inline-flex items-center gap-2 rounded-lg border border-line bg-raised px-3 py-2 text-xs font-semibold text-secondary hover:border-accent/50 hover:text-accent">
              <WalletCards size={15} /> Счёт отправителя
            </Link>
            <Link to={`/accounts/${encodeURIComponent(transaction.receiverAccount)}`} className="inline-flex items-center gap-2 rounded-lg border border-line bg-raised px-3 py-2 text-xs font-semibold text-secondary hover:border-accent/50 hover:text-accent">
              <WalletCards size={15} /> Счёт получателя
            </Link>
          </div>
        </Panel>

        <Panel title="Оценка операции" bodyClassName="p-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted">Риск-скор</p>
              <p className="mt-1 text-4xl font-semibold tracking-tight text-primary tabular-nums">{transaction.riskScore}<span className="ml-1 text-base font-normal text-muted">/ 100</span></p>
            </div>
            <RiskBadge level={transaction.riskLevel} showRange />
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-raised">
            <div className={`h-full rounded-full ${transaction.riskLevel === 'high' ? 'bg-risk-high' : transaction.riskLevel === 'medium' ? 'bg-risk-medium' : 'bg-risk-low'}`} style={{ width: `${transaction.riskScore}%` }} />
          </div>
          <div className="mt-6">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Причины оценки</h3>
            {hasReasons ? (
              <ul className="mt-3 space-y-3">
                {transaction.reasons?.map((reason, index) => (
                  <li key={`${reason}-${index}`} className="flex gap-2.5 rounded-lg border border-line bg-canvas/40 px-3 py-2.5 text-sm leading-5 text-secondary">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                    {reason}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-line bg-canvas/40 px-3 py-3 text-sm leading-5 text-muted">
                <CircleAlert size={16} className="mt-0.5 shrink-0" />
                Объяснение для этой оценки пока недоступно
              </div>
            )}
          </div>
        </Panel>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-accent/20 bg-accent/5 px-4 py-4">
        <ShieldCheck size={19} className="mt-0.5 shrink-0 text-accent" />
        <p className="text-sm leading-6 text-secondary">
          Оценка помогает определить приоритет проверки и не является доказательством мошенничества.
        </p>
      </div>

      <Panel title="Связанные счета" description="Откройте детали счёта или его связи" bodyClassName="p-5">
        <div className="grid gap-4 md:grid-cols-2">
          {[
            { accountId: transaction.senderAccount, account: sender, label: 'Отправитель' },
            { accountId: transaction.receiverAccount, account: receiver, label: 'Получатель' },
          ].map((item) => (
            <div key={item.accountId} className="rounded-xl border border-line bg-canvas/40 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-muted">{item.label}</p>
                  <p className="mt-1 break-all font-mono text-sm font-semibold text-primary">{item.accountId}</p>
                </div>
                {item.account && <RiskBadge level={item.account.riskLevel} score={item.account.riskScore} />}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link to={`/accounts/${encodeURIComponent(item.accountId)}`} className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:text-[var(--accent-hover)]">Детали счёта <ArrowRight size={13} /></Link>
                <Link to={`/graph?account=${encodeURIComponent(item.accountId)}`} className="inline-flex items-center gap-1 text-xs font-semibold text-secondary hover:text-accent"><Network size={13} /> Посмотреть связи</Link>
              </div>
            </div>
          ))}
        </div>
        <Link to={`/graph?account=${encodeURIComponent(transaction.senderAccount)}`} className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-accent hover:text-[var(--accent-hover)]">
          <Network size={15} /> Открыть граф связей
        </Link>
      </Panel>
    </div>
  )
}
