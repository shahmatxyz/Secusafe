export const RISK_LEVELS = ['low', 'medium', 'high'] as const

export type RiskLevel = (typeof RISK_LEVELS)[number]
export type AnalysisSource = 'demo' | 'api'
export type AnalysisStatus = 'idle' | 'uploading' | 'processing' | 'ready' | 'error'

/** A transaction exactly as supplied by an analysis provider. */
export interface Transaction {
  transactionId: string
  timestamp: string
  senderAccount: string
  receiverAccount: string
  amount: number
  channel: string | null
  city: string | null
  senderAccountAgeDays: number | null
  riskScore: number
  riskLevel: RiskLevel
  /** Null means that the provider did not supply an explanation. */
  reasons: string[] | null
}

export interface Account {
  accountId: string
  riskScore: number
  riskLevel: RiskLevel
  /** Null means that the provider did not supply an explanation. */
  reasons: string[] | null
  incomingCount: number | null
  outgoingCount: number | null
  /** Optional when the backend embeds the related operations instead of counts. */
  incomingTransactions?: Transaction[] | null
  outgoingTransactions?: Transaction[] | null
}

export interface AnalysisSummary {
  transactionCount: number
  uniqueAccountCount: number
  totalAmount: number
  riskCounts: Record<RiskLevel, number>
}

export interface GraphNode {
  accountId: string
  riskScore: number | null
  riskLevel: RiskLevel | null
}

export interface GraphEdge {
  edgeId: string
  transactionId: string
  sourceAccountId: string
  targetAccountId: string
  amount: number | null
  riskScore: number | null
}

export interface InvestigationChain {
  chainId: string
  transactionIds: string[]
  accountIds: string[]
  title?: string
}

export interface GraphData {
  nodes: GraphNode[]
  edges: GraphEdge[]
  /** Null means that the backend did not return chains. */
  chains: InvestigationChain[] | null
}

export interface Analysis {
  analysisId: string
  status: AnalysisStatus
  source: AnalysisSource
  fileName: string | null
  summary: AnalysisSummary | null
  transactions: Transaction[] | null
  accounts: Account[] | null
  error: string | null
  validationErrors: string[]
}

export interface AnalysisService {
  uploadCsv(file: File): Promise<Analysis>
  getAnalysis(analysisId: string): Promise<Analysis>
  getTransactions(analysisId: string): Promise<Transaction[]>
  getAccounts(analysisId: string): Promise<Account[]>
  getGraph(analysisId: string, accountId: string, depth: 1 | 2): Promise<GraphData>
  getResultsCsv(analysisId: string): Promise<Blob>
}
