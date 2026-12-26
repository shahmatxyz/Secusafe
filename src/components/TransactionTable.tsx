import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import type { Transaction } from '../types/analysis'
import { formatDate, formatDateShort, formatMoney } from '../utils/format'
import { RiskBadge } from './ui/RiskBadge'

function transactionPath(transactionId: string): string {
  return `/transactions/${encodeURIComponent(transactionId)}`
}

export function TransactionTable({ transactions }: { transactions: Transaction[] }) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[1160px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line bg-canvas/30 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
              <th className="px-5 py-3">ID операции</th>
              <th className="px-4 py-3">Дата и время</th>
              <th className="px-4 py-3">Отправитель</th>
              <th className="px-4 py-3">Получатель</th>
              <th className="px-4 py-3 text-right">Сумма</th>
              <th className="px-4 py-3">Канал</th>
              <th className="px-4 py-3 text-right">Риск-скор</th>
              <th className="px-4 py-3">Уровень</th>
              <th className="px-5 py-3">Причина / детали</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {transactions.map((transaction) => (
              <tr key={transaction.transactionId} className="transition-colors hover:bg-raised/45">
                <td className="px-5 py-4">
                  <Link to={transactionPath(transaction.transactionId)} className="font-mono text-xs font-semibold text-accent hover:text-[var(--accent-hover)]">
                    {transaction.transactionId}
                  </Link>
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-xs text-secondary">{formatDate(transaction.timestamp)}</td>
                <td className="px-4 py-4">
                  <Link to={`/accounts/${encodeURIComponent(transaction.senderAccount)}`} className="font-mono text-xs text-secondary hover:text-accent">
                    {transaction.senderAccount}
                  </Link>
                </td>
                <td className="px-4 py-4">
                  <Link to={`/accounts/${encodeURIComponent(transaction.receiverAccount)}`} className="font-mono text-xs text-secondary hover:text-accent">
                    {transaction.receiverAccount}
                  </Link>
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-right text-xs font-semibold text-primary tabular-nums">{formatMoney(transaction.amount)}</td>
                <td className="px-4 py-4 text-xs text-secondary">{transaction.channel || '—'}</td>
                <td className="px-4 py-4 text-right text-sm font-semibold text-primary tabular-nums">{transaction.riskScore}</td>
                <td className="px-4 py-4"><RiskBadge level={transaction.riskLevel} /></td>
                <td className="max-w-[240px] px-5 py-4">
                  <p className="truncate text-xs text-muted" title={transaction.reasons?.[0] || undefined}>
                    {transaction.reasons?.[0] || 'Объяснение недоступно'}
                  </p>
                  <Link to={transactionPath(transaction.transactionId)} className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-accent hover:text-[var(--accent-hover)]">
                    Подробнее <ArrowUpRight size={12} />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-line/70 md:hidden">
        {transactions.map((transaction) => (
          <article key={transaction.transactionId} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Link to={transactionPath(transaction.transactionId)} className="font-mono text-xs font-semibold text-accent">
                  {transaction.transactionId}
                </Link>
                <p className="mt-1.5 text-[11px] text-muted">{formatDateShort(transaction.timestamp)}</p>
              </div>
              <RiskBadge level={transaction.riskLevel} score={transaction.riskScore} />
            </div>
            <p className="mt-4 text-lg font-semibold text-primary tabular-nums">{formatMoney(transaction.amount)}</p>
            <div className="mt-3 space-y-1.5 text-xs text-secondary">
              <p className="break-all"><span className="text-muted">От:</span> {transaction.senderAccount}</p>
              <p className="break-all"><span className="text-muted">Кому:</span> {transaction.receiverAccount}</p>
              <p><span className="text-muted">Канал:</span> {transaction.channel || '—'}</p>
            </div>
            <Link to={transactionPath(transaction.transactionId)} className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-accent">
              Открыть детали <ArrowUpRight size={13} />
            </Link>
          </article>
        ))}
      </div>
    </>
  )
}
