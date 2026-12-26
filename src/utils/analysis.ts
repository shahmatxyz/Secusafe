import type { AnalysisSummary, Account, RiskLevel, Transaction } from '../types/analysis'

/** Aggregates supplied rows; it does not calculate or infer risk. */
export function summarizeAnalysis(
  transactions: Transaction[],
  accounts: Account[] = [],
): AnalysisSummary {
  const accountIds = new Set(accounts.map((account) => account.accountId))
  transactions.forEach((transaction) => {
    accountIds.add(transaction.senderAccount)
    accountIds.add(transaction.receiverAccount)
  })

  const riskCounts: Record<RiskLevel, number> = { low: 0, medium: 0, high: 0 }
  transactions.forEach((transaction) => {
    riskCounts[transaction.riskLevel] += 1
  })

  return {
    transactionCount: transactions.length,
    uniqueAccountCount: accountIds.size,
    totalAmount: transactions.reduce((sum, transaction) => sum + transaction.amount, 0),
    riskCounts,
  }
}

export function accountIncomingCount(account: Account): number | null {
  return account.incomingCount ?? account.incomingTransactions?.length ?? null
}

export function accountOutgoingCount(account: Account): number | null {
  return account.outgoingCount ?? account.outgoingTransactions?.length ?? null
}

export function transactionsForAccount(
  transactions: Transaction[],
  accountId: string,
): Transaction[] {
  return transactions.filter(
    (transaction) =>
      transaction.senderAccount === accountId || transaction.receiverAccount === accountId,
  )
}
