import type { RiskLevel } from '../types/analysis'

export const RISK_LABELS: Record<RiskLevel, string> = {
  low: 'Низкий',
  medium: 'Средний',
  high: 'Высокий',
}

export const RISK_DESCRIPTIONS: Record<RiskLevel, string> = {
  low: '0–39',
  medium: '40–69',
  high: '70–100',
}

const numberFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
export function formatNumber(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : numberFormatter.format(value)
}

export function formatMoney(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—'
  // The narrow KZT symbol can be rendered as "KZT" in some browsers.
  return `${numberFormatter.format(value)} ₸`
}

export function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatDateShort(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
