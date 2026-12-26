import type {
  Account,
  Analysis,
  AnalysisService,
  AnalysisStatus,
  AnalysisSummary,
  GraphData,
  GraphEdge,
  GraphNode,
  InvestigationChain,
  RiskLevel,
  Transaction,
} from '../types/analysis'

type JsonObject = Record<string, unknown>

export class ApiError extends Error {
  status: number

  constructor(message: string, status = 0) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asObject(value: unknown): JsonObject {
  return isObject(value) ? value : {}
}

function first(object: JsonObject, keys: string[]): unknown {
  for (const key of keys) {
    if (object[key] !== undefined) return object[key]
  }
  return undefined
}

function stringValue(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function numberValue(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

function requiredString(object: JsonObject, keys: string[], label: string): string {
  const value = stringValue(first(object, keys))
  if (!value) throw new ApiError(`API вернул некорректное поле: ${label}`)
  return value
}

function requiredNumber(object: JsonObject, keys: string[], label: string): number {
  const value = numberValue(first(object, keys))
  if (value === null) throw new ApiError(`API вернул некорректное поле: ${label}`)
  return value
}

function nullableString(object: JsonObject, keys: string[]): string | null {
  return stringValue(first(object, keys))
}

function nullableNumber(object: JsonObject, keys: string[]): number | null {
  return numberValue(first(object, keys))
}

function nullableStrings(value: unknown): string[] | null {
  if (value === null || value === undefined) return null
  if (!Array.isArray(value)) return null
  return value.filter((item): item is string => typeof item === 'string')
}

function normalizeRiskLevel(value: unknown, score: number | null): RiskLevel | null {
  if (value === 'low' || value === 'medium' || value === 'high') return value
  if (score === null) return null
  // Only the level thresholds from the interface contract are applied here.
  if (score >= 70) return 'high'
  if (score >= 40) return 'medium'
  return 'low'
}

function normalizeStatus(value: unknown): AnalysisStatus {
  if (value === 'ready' || value === 'completed' || value === 'success') return 'ready'
  if (value === 'error' || value === 'failed' || value === 'failure') return 'error'
  if (value === 'uploading') return 'uploading'
  return 'processing'
}

function unwrap(value: unknown, key: string): JsonObject {
  if (isObject(value) && isObject(value[key])) return value[key] as JsonObject
  return asObject(value)
}

function normalizeSummary(value: unknown): AnalysisSummary | null {
  const object = asObject(value)
  const transactionCount = nullableNumber(object, ['transactionCount', 'transaction_count', 'transactionsCount'])
  const uniqueAccountCount = nullableNumber(object, ['uniqueAccountCount', 'unique_account_count', 'uniqueAccounts'])
  const totalAmount = nullableNumber(object, ['totalAmount', 'total_amount'])
  const riskObject = asObject(first(object, ['riskCounts', 'risk_counts']))
  const low = nullableNumber(riskObject, ['low']) ?? nullableNumber(object, ['lowCount', 'low_count'])
  const medium = nullableNumber(riskObject, ['medium']) ?? nullableNumber(object, ['mediumCount', 'medium_count'])
  const high = nullableNumber(riskObject, ['high']) ?? nullableNumber(object, ['highCount', 'high_count'])

  if (
    transactionCount === null ||
    uniqueAccountCount === null ||
    totalAmount === null ||
    low === null ||
    medium === null ||
    high === null
  ) {
    return null
  }

  return {
    transactionCount,
    uniqueAccountCount,
    totalAmount,
    riskCounts: { low, medium, high },
  }
}

function normalizeTransaction(value: unknown): Transaction {
  const object = asObject(value)
  const riskScore = requiredNumber(object, ['riskScore', 'risk_score'], 'riskScore')
  return {
    transactionId: requiredString(object, ['transactionId', 'transaction_id', 'id'], 'transactionId'),
    timestamp: requiredString(object, ['timestamp'], 'timestamp'),
    senderAccount: requiredString(object, ['senderAccount', 'sender_account'], 'senderAccount'),
    receiverAccount: requiredString(object, ['receiverAccount', 'receiver_account'], 'receiverAccount'),
    amount: requiredNumber(object, ['amount'], 'amount'),
    channel: nullableString(object, ['channel']),
    city: nullableString(object, ['city']),
    senderAccountAgeDays: nullableNumber(object, ['senderAccountAgeDays', 'sender_account_age_days']),
    riskScore,
    riskLevel: normalizeRiskLevel(first(object, ['riskLevel', 'risk_level']), riskScore) ?? 'low',
    reasons: nullableStrings(first(object, ['reasons', 'explanations'])),
  }
}

function nullableTransactions(value: unknown): Transaction[] | null {
  if (!Array.isArray(value)) return null
  return value.map(normalizeTransaction)
}

function normalizeAccount(value: unknown): Account {
  const object = asObject(value)
  const riskScore = requiredNumber(object, ['riskScore', 'risk_score'], 'riskScore')
  const incomingTransactions = nullableTransactions(
    first(object, ['incomingTransactions', 'incoming_transactions', 'incoming']),
  )
  const outgoingTransactions = nullableTransactions(
    first(object, ['outgoingTransactions', 'outgoing_transactions', 'outgoing']),
  )
  return {
    accountId: requiredString(object, ['accountId', 'account_id', 'id'], 'accountId'),
    riskScore,
    riskLevel: normalizeRiskLevel(first(object, ['riskLevel', 'risk_level']), riskScore) ?? 'low',
    reasons: nullableStrings(first(object, ['reasons', 'explanations'])),
    incomingCount:
      nullableNumber(object, ['incomingCount', 'incoming_count', 'incoming']) ?? incomingTransactions?.length ?? null,
    outgoingCount:
      nullableNumber(object, ['outgoingCount', 'outgoing_count', 'outgoing']) ?? outgoingTransactions?.length ?? null,
    incomingTransactions,
    outgoingTransactions,
  }
}

function normalizeAnalysis(value: unknown): Analysis {
  const object = unwrap(value, 'analysis')
  const riskSummary = normalizeSummary(first(object, ['summary']) ?? object)
  return {
    analysisId: requiredString(object, ['analysisId', 'analysis_id', 'id'], 'analysisId'),
    status: normalizeStatus(first(object, ['status'])),
    source: 'api',
    fileName: nullableString(object, ['fileName', 'file_name']),
    summary: riskSummary,
    transactions: null,
    accounts: null,
    error: nullableString(object, ['error', 'message']),
    validationErrors: nullableStrings(first(object, ['validationErrors', 'validation_errors'])) ?? [],
  }
}

function normalizeGraphNode(value: unknown): GraphNode {
  const object = asObject(value)
  const riskScore = nullableNumber(object, ['riskScore', 'risk_score'])
  return {
    accountId: requiredString(object, ['accountId', 'account_id', 'id'], 'graph node accountId'),
    riskScore,
    riskLevel: normalizeRiskLevel(first(object, ['riskLevel', 'risk_level']), riskScore),
  }
}

function normalizeGraphEdge(value: unknown): GraphEdge {
  const object = asObject(value)
  return {
    edgeId: requiredString(object, ['edgeId', 'edge_id', 'id'], 'graph edgeId'),
    transactionId: requiredString(object, ['transactionId', 'transaction_id'], 'graph transactionId'),
    sourceAccountId: requiredString(object, ['sourceAccountId', 'source_account', 'source'], 'graph source'),
    targetAccountId: requiredString(object, ['targetAccountId', 'target_account', 'target'], 'graph target'),
    amount: nullableNumber(object, ['amount']),
    riskScore: nullableNumber(object, ['riskScore', 'risk_score']),
  }
}

function normalizeChain(value: unknown): InvestigationChain {
  const object = asObject(value)
  const transactionIds = nullableStrings(first(object, ['transactionIds', 'transaction_ids'])) ?? []
  const accountIds = nullableStrings(first(object, ['accountIds', 'account_ids'])) ?? []
  return {
    chainId: requiredString(object, ['chainId', 'chain_id', 'id'], 'chainId'),
    transactionIds,
    accountIds,
    title: nullableString(object, ['title', 'label']) ?? undefined,
  }
}

function normalizeGraph(value: unknown): GraphData {
  const object = unwrap(value, 'graph')
  const rawNodes = Array.isArray(object.nodes) ? object.nodes : []
  const rawEdges = Array.isArray(object.edges) ? object.edges : []
  const rawChains = first(object, ['chains', 'foundChains', 'found_chains'])
  return {
    nodes: rawNodes.map(normalizeGraphNode),
    edges: rawEdges.map(normalizeGraphEdge),
    chains:
      rawChains === null || rawChains === undefined
        ? null
        : Array.isArray(rawChains)
          ? rawChains.map(normalizeChain)
          : null,
  }
}

function extractRows(value: unknown, key: 'transactions' | 'accounts'): unknown[] {
  if (Array.isArray(value)) return value
  if (isObject(value)) {
    if (Array.isArray(value[key])) return value[key] as unknown[]
    if (Array.isArray(value.data)) return value.data as unknown[]
    if (isObject(value.data) && Array.isArray(value.data[key])) return value.data[key] as unknown[]
  }
  throw new ApiError('API вернул некорректный список данных')
}

export class ApiAnalysisService implements AnalysisService {
  private readonly baseUrl: string

  constructor(baseUrl?: string) {
    const configured = baseUrl ?? (import.meta.env.VITE_API_BASE_URL as string | undefined)
    this.baseUrl = (configured || '/api').replace(/\/+$/, '') || '/api'
  }

  private async request(path: string, init: RequestInit = {}): Promise<unknown> {
    let response: Response
    try {
      response = await fetch(`${this.baseUrl}${path}`, init)
    } catch {
      throw new ApiError('Сервер анализа пока не подключён')
    }

    if (!response.ok) {
      let message = `API вернул ошибку ${response.status}`
      try {
        const body = (await response.json()) as unknown
        if (isObject(body)) {
          message = stringValue(first(body, ['error', 'message'])) ?? message
        }
      } catch {
        // Keep the HTTP status message when the response is not JSON.
      }
      throw new ApiError(message, response.status)
    }

    const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''
    if (!contentType.includes('json')) {
      throw new ApiError('Сервер анализа пока не подключён')
    }
    try {
      return (await response.json()) as unknown
    } catch {
      throw new ApiError('API вернул некорректный JSON-ответ')
    }
  }

  async uploadCsv(file: File): Promise<Analysis> {
    const body = new FormData()
    body.append('file', file)
    const result = await this.request('/analyses', { method: 'POST', body })
    return normalizeAnalysis(result)
  }

  async getAnalysis(analysisId: string): Promise<Analysis> {
    const result = await this.request(`/analyses/${encodeURIComponent(analysisId)}`)
    return normalizeAnalysis(result)
  }

  async getTransactions(analysisId: string): Promise<Transaction[]> {
    const result = await this.request(`/analyses/${encodeURIComponent(analysisId)}/transactions`)
    return extractRows(result, 'transactions').map(normalizeTransaction)
  }

  async getAccounts(analysisId: string): Promise<Account[]> {
    const result = await this.request(`/analyses/${encodeURIComponent(analysisId)}/accounts`)
    return extractRows(result, 'accounts').map(normalizeAccount)
  }

  async getGraph(
    analysisId: string,
    accountId: string,
    depth: 1 | 2,
  ): Promise<GraphData> {
    const query = new URLSearchParams({ accountId, depth: String(depth) })
    const result = await this.request(
      `/analyses/${encodeURIComponent(analysisId)}/graph?${query.toString()}`,
    )
    return normalizeGraph(result)
  }

  async getResultsCsv(analysisId: string): Promise<Blob> {
    let response: Response
    try {
      response = await fetch(
        `${this.baseUrl}/analyses/${encodeURIComponent(analysisId)}/results.csv`,
      )
    } catch {
      throw new ApiError('Сервер анализа пока не подключён')
    }
    if (!response.ok) throw new ApiError(`Не удалось скачать results.csv (${response.status})`, response.status)
    return response.blob()
  }
}
