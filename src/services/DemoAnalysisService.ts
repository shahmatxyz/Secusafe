import type { Account, Analysis, AnalysisService, GraphData, Transaction } from '../types/analysis'
import {
  DEMO_ANALYSIS_ID,
  createDemoAnalysis,
  createDemoGraph,
  getDemoAccounts,
  getDemoTransactions,
} from './demoData'

/** Explicit UI-test provider. It never reads or analyses a user-selected CSV. */
export class DemoAnalysisService implements AnalysisService {
  async uploadCsv(): Promise<Analysis> {
    throw new Error('Демо-режим не принимает CSV. Выйдите из демо и подключите API.')
  }

  async getAnalysis(analysisId: string): Promise<Analysis> {
    if (analysisId !== DEMO_ANALYSIS_ID) throw new Error('Демо-анализ не найден')
    return createDemoAnalysis()
  }

  async getTransactions(analysisId: string): Promise<Transaction[]> {
    if (analysisId !== DEMO_ANALYSIS_ID) throw new Error('Демо-анализ не найден')
    return getDemoTransactions()
  }

  async getAccounts(analysisId: string): Promise<Account[]> {
    if (analysisId !== DEMO_ANALYSIS_ID) throw new Error('Демо-анализ не найден')
    return getDemoAccounts()
  }

  async getGraph(
    analysisId: string,
    accountId: string,
    depth: 1 | 2,
  ): Promise<GraphData> {
    if (analysisId !== DEMO_ANALYSIS_ID) throw new Error('Демо-анализ не найден')
    return createDemoGraph(accountId, depth)
  }

  async getResultsCsv(): Promise<Blob> {
    throw new Error('Экспорт results.csv доступен только после реального анализа через API')
  }
}
