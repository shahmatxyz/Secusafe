import type {
  Account,
  Analysis,
  GraphData,
  InvestigationChain,
  Transaction,
} from '../types/analysis'
import { summarizeAnalysis } from '../utils/analysis'

export const DEMO_ANALYSIS_ID = 'demo-fiction-interface'

/*
 * These are hand-written fictional fixtures for UI testing only.
 * They are not organizer data and are not output from a risk model.
 */
const FICTIONAL_TRANSACTIONS: Transaction[] = [
  {
    transactionId: 'DEMO-TX-001',
    timestamp: '2026-12-18T09:14:00+06:00',
    senderAccount: 'DEMO-A01',
    receiverAccount: 'DEMO-A02',
    amount: 1250000,
    channel: 'Мобильное приложение',
    city: 'Алматы',
    senderAccountAgeDays: 420,
    riskScore: 91,
    riskLevel: 'high',
    reasons: ['Крупная операция в короткий интервал времени', 'Тестовая причина для демонстрации приоритета'],
  },
  {
    transactionId: 'DEMO-TX-002',
    timestamp: '2026-12-18T09:21:00+06:00',
    senderAccount: 'DEMO-A02',
    receiverAccount: 'DEMO-A03',
    amount: 840000,
    channel: 'Интернет-банк',
    city: 'Алматы',
    senderAccountAgeDays: 280,
    riskScore: 78,
    riskLevel: 'high',
    reasons: ['Последующий перевод в тестовой цепочке'],
  },
  {
    transactionId: 'DEMO-TX-003',
    timestamp: '2026-12-18T10:03:00+06:00',
    senderAccount: 'DEMO-A03',
    receiverAccount: 'DEMO-A04',
    amount: 420000,
    channel: 'Мобильное приложение',
    city: 'Астана',
    senderAccountAgeDays: 95,
    riskScore: 64,
    riskLevel: 'medium',
    reasons: ['Операция требует дополнительной проверки'],
  },
  {
    transactionId: 'DEMO-TX-004',
    timestamp: '2026-12-18T10:18:00+06:00',
    senderAccount: 'DEMO-A04',
    receiverAccount: 'DEMO-A05',
    amount: 390000,
    channel: 'Терминал',
    city: 'Астана',
    senderAccountAgeDays: 34,
    riskScore: 72,
    riskLevel: 'high',
    reasons: ['Новый счёт в тестовом наборе'],
  },
  {
    transactionId: 'DEMO-TX-005',
    timestamp: '2026-12-18T11:42:00+06:00',
    senderAccount: 'DEMO-A05',
    receiverAccount: 'DEMO-A06',
    amount: 275000,
    channel: 'Мобильное приложение',
    city: 'Шымкент',
    senderAccountAgeDays: 190,
    riskScore: 58,
    riskLevel: 'medium',
    reasons: ['Средний приоритет проверки'],
  },
  {
    transactionId: 'DEMO-TX-006',
    timestamp: '2026-12-18T12:06:00+06:00',
    senderAccount: 'DEMO-A06',
    receiverAccount: 'DEMO-A07',
    amount: 180000,
    channel: 'Интернет-банк',
    city: 'Шымкент',
    senderAccountAgeDays: 510,
    riskScore: 36,
    riskLevel: 'low',
    reasons: ['Тестовая оценка низкого приоритета'],
  },
  {
    transactionId: 'DEMO-TX-007',
    timestamp: '2026-12-18T13:27:00+06:00',
    senderAccount: 'DEMO-A07',
    receiverAccount: 'DEMO-A08',
    amount: 95000,
    channel: 'Терминал',
    city: 'Караганда',
    senderAccountAgeDays: 75,
    riskScore: 22,
    riskLevel: 'low',
    reasons: ['Обычная операция в демонстрационном наборе'],
  },
  {
    transactionId: 'DEMO-TX-008',
    timestamp: '2026-12-18T14:11:00+06:00',
    senderAccount: 'DEMO-A08',
    receiverAccount: 'DEMO-A01',
    amount: 60000,
    channel: 'Мобильное приложение',
    city: 'Караганда',
    senderAccountAgeDays: 22,
    riskScore: 14,
    riskLevel: 'low',
    reasons: ['Тестовая причина низкого приоритета'],
  },
  {
    transactionId: 'DEMO-TX-009',
    timestamp: '2026-12-18T15:36:00+06:00',
    senderAccount: 'DEMO-A02',
    receiverAccount: 'DEMO-A05',
    amount: 510000,
    channel: 'Интернет-банк',
    city: 'Алматы',
    senderAccountAgeDays: 280,
    riskScore: 69,
    riskLevel: 'medium',
    reasons: ['Пограничное значение тестового приоритета'],
  },
  {
    transactionId: 'DEMO-TX-010',
    timestamp: '2026-12-18T16:02:00+06:00',
    senderAccount: 'DEMO-A01',
    receiverAccount: 'DEMO-A07',
    amount: 225000,
    channel: 'Мобильное приложение',
    city: 'Алматы',
    senderAccountAgeDays: 420,
    riskScore: 81,
    riskLevel: 'high',
    reasons: ['Высокий приоритет в вымышленном наборе'],
  },
  {
    transactionId: 'DEMO-TX-011',
    timestamp: '2026-12-18T16:48:00+06:00',
    senderAccount: 'DEMO-A03',
    receiverAccount: 'DEMO-A06',
    amount: 130000,
    channel: 'Терминал',
    city: 'Астана',
    senderAccountAgeDays: 95,
    riskScore: 47,
    riskLevel: 'medium',
    reasons: ['Средний приоритет проверки'],
  },
  {
    transactionId: 'DEMO-TX-012',
    timestamp: '2026-12-18T17:19:00+06:00',
    senderAccount: 'DEMO-A04',
    receiverAccount: 'DEMO-A02',
    amount: 75000,
    channel: 'Мобильное приложение',
    city: 'Астана',
    senderAccountAgeDays: 34,
    riskScore: 28,
    riskLevel: 'low',
    reasons: ['Низкий приоритет в демонстрации'],
  },
  {
    transactionId: 'DEMO-TX-013',
    timestamp: '2026-12-18T18:05:00+06:00',
    senderAccount: 'DEMO-A05',
    receiverAccount: 'DEMO-A08',
    amount: 110000,
    channel: 'Интернет-банк',
    city: 'Шымкент',
    senderAccountAgeDays: 190,
    riskScore: 62,
    riskLevel: 'medium',
    reasons: ['Тестовая причина среднего приоритета'],
  },
  {
    transactionId: 'DEMO-TX-014',
    timestamp: '2026-12-18T18:44:00+06:00',
    senderAccount: 'DEMO-A06',
    receiverAccount: 'DEMO-A01',
    amount: 45000,
    channel: 'Терминал',
    city: 'Шымкент',
    senderAccountAgeDays: 510,
    riskScore: 19,
    riskLevel: 'low',
    reasons: ['Низкий приоритет в демонстрации'],
  },
  {
    transactionId: 'DEMO-TX-015',
    timestamp: '2026-12-18T19:16:00+06:00',
    senderAccount: 'DEMO-A07',
    receiverAccount: 'DEMO-A03',
    amount: 88000,
    channel: 'Мобильное приложение',
    city: 'Караганда',
    senderAccountAgeDays: 75,
    riskScore: 41,
    riskLevel: 'medium',
    reasons: ['Пограничное значение тестового приоритета'],
  },
  {
    transactionId: 'DEMO-TX-016',
    timestamp: '2026-12-18T20:02:00+06:00',
    senderAccount: 'DEMO-A08',
    receiverAccount: 'DEMO-A04',
    amount: 32000,
    channel: 'Интернет-банк',
    city: 'Караганда',
    senderAccountAgeDays: 22,
    riskScore: 9,
    riskLevel: 'low',
    reasons: null,
  },
]

const FICTIONAL_ACCOUNTS: Account[] = [
  {
    accountId: 'DEMO-A01',
    riskScore: 82,
    riskLevel: 'high',
    reasons: ['Высокий приоритет вручную задан для тестового счёта'],
    incomingCount: null,
    outgoingCount: null,
  },
  {
    accountId: 'DEMO-A02',
    riskScore: 67,
    riskLevel: 'medium',
    reasons: ['Средний приоритет вручную задан для тестового счёта'],
    incomingCount: null,
    outgoingCount: null,
  },
  {
    accountId: 'DEMO-A03',
    riskScore: 44,
    riskLevel: 'medium',
    reasons: ['Средний приоритет вручную задан для тестового счёта'],
    incomingCount: null,
    outgoingCount: null,
  },
  {
    accountId: 'DEMO-A04',
    riskScore: 18,
    riskLevel: 'low',
    reasons: ['Низкий приоритет вручную задан для тестового счёта'],
    incomingCount: null,
    outgoingCount: null,
  },
  {
    accountId: 'DEMO-A05',
    riskScore: 76,
    riskLevel: 'high',
    reasons: ['Высокий приоритет вручную задан для тестового счёта'],
    incomingCount: null,
    outgoingCount: null,
  },
  {
    accountId: 'DEMO-A06',
    riskScore: 31,
    riskLevel: 'low',
    reasons: ['Низкий приоритет вручную задан для тестового счёта'],
    incomingCount: null,
    outgoingCount: null,
  },
  {
    accountId: 'DEMO-A07',
    riskScore: 55,
    riskLevel: 'medium',
    reasons: ['Средний приоритет вручную задан для тестового счёта'],
    incomingCount: null,
    outgoingCount: null,
  },
  {
    accountId: 'DEMO-A08',
    riskScore: 12,
    riskLevel: 'low',
    reasons: null,
    incomingCount: null,
    outgoingCount: null,
  },
]

/* This chain is explicitly supplied fixture data, not a frontend discovery algorithm. */
export const DEMO_CHAINS: InvestigationChain[] = [
  {
    chainId: 'DEMO-CHAIN-001',
    transactionIds: ['DEMO-TX-001', 'DEMO-TX-002'],
    accountIds: ['DEMO-A01', 'DEMO-A02', 'DEMO-A03'],
    title: 'Вымышленная тестовая цепочка',
  },
]

export function getDemoTransactions(): Transaction[] {
  return FICTIONAL_TRANSACTIONS.map((transaction) => ({
    ...transaction,
    reasons: transaction.reasons ? [...transaction.reasons] : null,
  }))
}

export function getDemoAccounts(): Account[] {
  const transactions = FICTIONAL_TRANSACTIONS
  return FICTIONAL_ACCOUNTS.map((account) => ({
    ...account,
    reasons: account.reasons ? [...account.reasons] : null,
    incomingCount: transactions.filter((transaction) => transaction.receiverAccount === account.accountId).length,
    outgoingCount: transactions.filter((transaction) => transaction.senderAccount === account.accountId).length,
  }))
}

export function createDemoAnalysis(): Analysis {
  const transactions = getDemoTransactions()
  const accounts = getDemoAccounts()
  return {
    analysisId: DEMO_ANALYSIS_ID,
    status: 'ready',
    source: 'demo',
    fileName: 'Вымышленный тестовый набор',
    summary: summarizeAnalysis(transactions, accounts),
    transactions,
    accounts,
    error: null,
    validationErrors: [],
  }
}

export function createDemoGraph(accountId: string, depth: 1 | 2): GraphData {
  const allowed = new Set<string>([accountId])
  let frontier = new Set<string>([accountId])

  for (let step = 0; step < depth; step += 1) {
    const next = new Set<string>()
    FICTIONAL_TRANSACTIONS.forEach((transaction) => {
      if (frontier.has(transaction.senderAccount)) next.add(transaction.receiverAccount)
      if (frontier.has(transaction.receiverAccount)) next.add(transaction.senderAccount)
    })
    next.forEach((id) => allowed.add(id))
    frontier = next
  }

  const accounts = getDemoAccounts()
  const accountMap = new Map(accounts.map((account) => [account.accountId, account]))
  const edges = FICTIONAL_TRANSACTIONS.filter(
    (transaction) => allowed.has(transaction.senderAccount) && allowed.has(transaction.receiverAccount),
  ).map((transaction) => ({
    edgeId: `DEMO-EDGE-${transaction.transactionId}`,
    transactionId: transaction.transactionId,
    sourceAccountId: transaction.senderAccount,
    targetAccountId: transaction.receiverAccount,
    amount: transaction.amount,
    riskScore: transaction.riskScore,
  }))
  const edgeTransactionIds = new Set(edges.map((edge) => edge.transactionId))
  const chains = DEMO_CHAINS.filter(
    (chain) =>
      chain.accountIds.includes(accountId) &&
      chain.accountIds.every((id) => allowed.has(id)) &&
      chain.transactionIds.every((id) => edgeTransactionIds.has(id)),
  )

  return {
    nodes: [...allowed].map((id) => {
      const account = accountMap.get(id)
      return {
        accountId: id,
        riskScore: account?.riskScore ?? null,
        riskLevel: account?.riskLevel ?? null,
      }
    }),
    edges,
    chains,
  }
}
