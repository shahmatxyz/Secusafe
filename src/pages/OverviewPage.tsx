import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowLeftRight,
  CheckCircle2,
  CircleDollarSign,
  Database,
  FileSearch,
  LoaderCircle,
  Network,
  ShieldAlert,
  ShieldCheck,
  WalletCards,
  type LucideIcon,
} from 'lucide-react'
import { useAnalysis } from '../context/AnalysisContext'
import { FileDropzone } from '../components/ui/FileDropzone'
import { Panel } from '../components/ui/Panel'
import { RiskBadge } from '../components/ui/RiskBadge'
import { EmptyState } from '../components/ui/EmptyState'
import { Skeleton } from '../components/ui/Skeleton'
import { ResultsExportButton } from '../components/ResultsExportButton'
import { RISK_LEVELS } from '../types/analysis'
import { accountIncomingCount, accountOutgoingCount } from '../utils/analysis'
import type { Account, Transaction } from '../types/analysis'
import {
  formatDateShort,
  formatMoney,
  formatNumber,
  RISK_DESCRIPTIONS,
  RISK_LABELS,
} from '../utils/format'

const expectedColumns = [
  'transaction_id',
  'timestamp',
  'sender_account',
  'receiver_account',
  'amount',
  'channel',
  'city',
  'sender_account_age_days',
]

const riskBarClasses = {
  low: 'bg-risk-low',
  medium: 'bg-risk-medium',
  high: 'bg-risk-high',
} as const

function UploadOverview() {
  const { analysis, error } = useAnalysis()
  return (
    <div className="page-enter space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">Новый анализ</p>
          <h2 className="text-2xl font-semibold tracking-tight text-primary sm:text-3xl">
            Загрузите транзакции для анализа
          </h2>
          <p className="mt-3 text-sm leading-6 text-secondary">
            Выберите CSV-файл. После подключения сервера здесь появятся оценки операций, объяснения и связи между счетами.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] text-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-muted" />
          Фронтенд · сервер не подключён
        </span>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-risk-high/30 bg-risk-high/10 px-4 py-3 text-sm text-risk-high">
          <ShieldAlert size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Не удалось получить результаты</p>
            <p className="mt-1 text-xs leading-5">{error}</p>
          </div>
        </div>
      )}

      {analysis?.status === 'error' && analysis.validationErrors.length > 0 && (
        <Panel title="Ошибки валидации от сервера" className="border-risk-high/30">
          <ul className="list-disc space-y-1 pl-5 text-sm text-secondary">
            {analysis.validationErrors.map((validationError) => <li key={validationError}>{validationError}</li>)}
          </ul>
        </Panel>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[1.08fr_.92fr]">
        <Panel className="overflow-hidden" bodyClassName="p-5 sm:p-6">
          <FileDropzone />
        </Panel>

        <div className="space-y-6">
          <Panel
            title="Что появится после анализа"
            description="Интерфейс покажет только данные, возвращённые API."
          >
            <ol className="space-y-4">
              {[
                { icon: FileSearch, title: 'Сводка данных', text: 'Количество операций, счетов и общая сумма.' },
                { icon: ShieldCheck, title: 'Приоритет проверки', text: 'Риск-скор и текстовые причины от анализатора.' },
                { icon: Network, title: 'Связи и цепочки', text: 'Граф счетов и цепочки, если их вернёт API.' },
              ].map((step) => {
                const Icon = step.icon
                return (
                  <li key={step.title} className="flex gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-raised text-accent">
                      <Icon size={16} aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-primary">{step.title}</p>
                      <p className="mt-1 text-xs leading-5 text-muted">{step.text}</p>
                    </div>
                  </li>
                )
              })}
            </ol>
          </Panel>

          <Panel title="Ожидаемые колонки CSV" bodyClassName="p-5">
            <div className="flex flex-wrap gap-2">
              {expectedColumns.map((column) => (
                <code key={column} className="rounded-md border border-line bg-canvas px-2 py-1 text-[11px] text-secondary">
                  {column}
                </code>
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-muted">
              Фронтенд проверяет только наличие файла и расширение .csv. Полная валидация остаётся на backend.
            </p>
          </Panel>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-risk-medium/25 bg-risk-medium/5 px-4 py-3">
        <ShieldAlert size={18} className="mt-0.5 shrink-0 text-risk-medium" />
        <div>
          <p className="text-sm font-semibold text-risk-medium">Используйте только вымышленные данные</p>
          <p className="mt-1 text-xs leading-5 text-muted">Не загружайте реальные персональные или банковские данные в этот прототип.</p>
        </div>
      </div>
    </div>
  )
}

function AnalysisProgress() {
  const { analysis } = useAnalysis()
  const uploading = analysis?.status === 'uploading'
  return (
    <div className="page-enter space-y-6">
      <Panel className="overflow-hidden">
        <div className="flex flex-col items-start gap-5 p-6 sm:flex-row sm:items-center">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-accent/25 bg-accent/10 text-accent">
            <LoaderCircle size={23} className="motion-safe:animate-spin" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-primary">{uploading ? 'Файл отправляется' : 'Анализ выполняется'}</h2>
            <p className="mt-2 text-sm text-secondary">{analysis?.fileName || 'CSV-файл'}</p>
            <p className="mt-2 text-xs leading-5 text-muted">
              Состояние приходит от сервера. Прогресс в процентах не рассчитывается на фронтенде.
            </p>
          </div>
        </div>
      </Panel>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-28" />)}
      </div>
      <Panel title="Ожидаем результаты"><Skeleton className="h-52 w-full" /></Panel>
    </div>
  )
}

function StatCard({
  label,
  value,
  note,
  icon: Icon,
  accent = false,
}: {
  label: string
  value: string
  note: string
  icon: LucideIcon
  accent?: boolean
}) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-muted">{label}</p>
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg border ${accent ? 'border-risk-high/25 bg-risk-high/10 text-risk-high' : 'border-line bg-raised text-accent'}`}>
          <Icon size={16} aria-hidden="true" />
        </div>
      </div>
      <p className="mt-3 truncate text-2xl font-semibold tracking-tight text-primary tabular-nums" title={value}>{value}</p>
      <p className="mt-2 text-[11px] leading-4 text-muted">{note}</p>
    </div>
  )
}

function PriorityOperations({ transactions }: { transactions: Transaction[] }) {
  const priority = [...transactions].sort((a, b) => b.riskScore - a.riskScore).slice(0, 5)
  return (
    <Panel
      title="Операции для проверки"
      description="Первые пять по риск-скору. Это приоритет проверки, не обвинение."
      action={<Link to="/transactions" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:text-[var(--accent-hover)]">Все операции <ArrowRight size={14} /></Link>}
      bodyClassName="p-0"
    >
      {priority.length === 0 ? (
        <EmptyState icon={ArrowLeftRight} title="Операций нет" description="В полученном наборе данных нет транзакций для отображения." />
      ) : (
        <div className="divide-y divide-line/70">
          {priority.map((transaction) => (
            <Link
              key={transaction.transactionId}
              to={`/transactions/${encodeURIComponent(transaction.transactionId)}`}
              className="grid gap-3 px-5 py-4 transition-colors hover:bg-raised/60 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-primary">{transaction.transactionId}</span>
                  <RiskBadge level={transaction.riskLevel} />
                </div>
                <p className="mt-2 truncate text-xs text-muted">
                  {transaction.senderAccount} <span className="px-1 text-line">→</span> {transaction.receiverAccount}
                </p>
                <p className="mt-1 text-[11px] text-muted">{formatDateShort(transaction.timestamp)}</p>
              </div>
              <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                <span className="text-sm font-semibold text-primary tabular-nums">{formatMoney(transaction.amount)}</span>
                <span className="text-xs font-semibold text-secondary tabular-nums">риск {transaction.riskScore}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </Panel>
  )
}

function RiskDistribution({ transactions, total }: { transactions: Transaction[]; total: number }) {
  return (
    <Panel title="Распределение по уровням риска" description="Количество операций в каждом диапазоне" bodyClassName="p-5">
      <div className="space-y-5">
        {RISK_LEVELS.map((level) => {
          const count = transactions.filter((transaction) => transaction.riskLevel === level).length
          const percentage = total > 0 ? (count / total) * 100 : 0
          return (
            <div key={level}>
              <div className="mb-2 flex items-center justify-between gap-3 text-xs">
                <span className="font-medium text-secondary">{RISK_LABELS[level]} <span className="ml-1 text-[10px] text-muted">{RISK_DESCRIPTIONS[level]}</span></span>
                <span className="font-semibold text-primary tabular-nums">{count}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-raised">
                <div className={`h-full rounded-full ${riskBarClasses[level]}`} style={{ width: `${percentage}%` }} />
              </div>
              <p className="mt-1.5 text-[10px] text-muted">{Math.round(percentage)}% от операций в наборе</p>
            </div>
          )
        })}
      </div>
      <div className="mt-6 border-t border-line pt-4">
        <Link to="/transactions" className="inline-flex items-center gap-2 text-xs font-semibold text-accent hover:text-[var(--accent-hover)]">
          Открыть таблицу транзакций <ArrowRight size={14} />
        </Link>
      </div>
    </Panel>
  )
}

function TopAccounts({ accounts }: { accounts: Account[] }) {
  const topAccounts = [...accounts].sort((a, b) => b.riskScore - a.riskScore).slice(0, 4)
  return (
    <Panel
      title="Счета с высоким приоритетом"
      description="Оценки счетов предоставлены анализом"
      action={<Link to="/accounts" className="text-xs font-semibold text-accent hover:text-[var(--accent-hover)]">Все счета</Link>}
      bodyClassName="p-0"
    >
      {topAccounts.length === 0 ? (
        <p className="p-5 text-sm text-muted">Счета не предоставлены.</p>
      ) : (
        <div className="divide-y divide-line/70">
          {topAccounts.map((account) => (
            <Link key={account.accountId} to={`/accounts/${encodeURIComponent(account.accountId)}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-raised/60">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-raised text-secondary"><WalletCards size={15} /></div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-xs font-semibold text-primary">{account.accountId}</p>
                <p className="mt-1 text-[11px] text-muted">Входящих: {formatNumber(accountIncomingCount(account))} · Исходящих: {formatNumber(accountOutgoingCount(account))}</p>
              </div>
              <RiskBadge level={account.riskLevel} score={account.riskScore} />
            </Link>
          ))}
        </div>
      )}
    </Panel>
  )
}

function ReadyOverview() {
  const { analysis, error } = useAnalysis()
  if (!analysis) return null
  const transactions = analysis.transactions ?? []
  const accounts = analysis.accounts ?? []
  const summary = analysis.summary

  if (!summary) {
    return (
      <Panel>
        <EmptyState icon={Database} title="Сводка не предоставлена" description="API не вернул сводку и операции. Проверьте формат ответа API." />
      </Panel>
    )
  }

  return (
    <div className="page-enter space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
              <CheckCircle2 size={14} /> Анализ готов
            </span>
            {analysis.source === 'demo' && <span className="rounded-full border border-risk-medium/30 bg-risk-medium/10 px-2 py-0.5 text-[10px] font-semibold text-risk-medium">Тестовый набор</span>}
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-primary sm:text-3xl">Обзор анализа</h2>
          <p className="mt-2 text-sm text-secondary">
            {analysis.source === 'demo'
              ? 'Вымышленные операции и заранее заданные оценки для проверки интерфейса.'
              : 'Данные получены от сервера анализа.'}
          </p>
        </div>
        <ResultsExportButton />
      </div>

      {error && <div role="alert" className="rounded-lg border border-risk-high/30 bg-risk-high/10 px-4 py-3 text-sm text-risk-high">{error}</div>}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Транзакции" value={formatNumber(summary.transactionCount)} note="Операций в текущем наборе" icon={ArrowLeftRight} />
        <StatCard label="Уникальные счета" value={formatNumber(summary.uniqueAccountCount)} note="Идентификаторов счетов" icon={WalletCards} />
        <StatCard label="Общая сумма" value={formatMoney(summary.totalAmount)} note="Сумма операций в тенге" icon={CircleDollarSign} />
        <StatCard label="Высокий риск" value={formatNumber(summary.riskCounts.high)} note="Операции для приоритетной проверки" icon={ShieldAlert} accent />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(280px,.75fr)]">
        <PriorityOperations transactions={transactions} />
        <RiskDistribution transactions={transactions} total={summary.transactionCount} />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(280px,.75fr)]">
        <TopAccounts accounts={accounts} />
        <Panel title="Как читать оценки" bodyClassName="p-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent/25 bg-accent/10 text-accent"><ShieldCheck size={18} /></div>
          <p className="mt-4 text-sm leading-6 text-secondary">
            Риск-скор от 0 до 100 помогает выбрать операции для проверки. Это не доказательство мошенничества и не подтверждённая вероятность в процентах.
          </p>
          <p className="mt-3 text-xs leading-5 text-muted">Окончательное решение всегда принимает аналитик.</p>
          <Link to="/graph" className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-accent hover:text-[var(--accent-hover)]">
            <Network size={15} /> Посмотреть граф связей
          </Link>
        </Panel>
      </div>
    </div>
  )
}

export function OverviewPage() {
  const { analysis, busy } = useAnalysis()
  if (analysis && busy && (analysis.status === 'uploading' || analysis.status === 'processing')) {
    return <AnalysisProgress />
  }
  if (!analysis || analysis.status === 'idle' || analysis.status === 'error') return <UploadOverview />
  if (analysis.status === 'uploading' || analysis.status === 'processing') return <AnalysisProgress />
  return <ReadyOverview />
}
