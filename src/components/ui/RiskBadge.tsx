import { ShieldAlert, ShieldCheck, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { RiskLevel } from '../../types/analysis'
import { RISK_DESCRIPTIONS, RISK_LABELS } from '../../utils/format'

const config: Record<RiskLevel, { icon: LucideIcon; className: string }> = {
  low: { icon: ShieldCheck, className: 'border-risk-low/30 bg-risk-low/10 text-risk-low' },
  medium: { icon: TriangleAlert, className: 'border-risk-medium/30 bg-risk-medium/10 text-risk-medium' },
  high: { icon: ShieldAlert, className: 'border-risk-high/30 bg-risk-high/10 text-risk-high' },
}

export function RiskBadge({
  level,
  score,
  showRange = false,
  className = '',
}: {
  level: RiskLevel
  score?: number | null
  showRange?: boolean
  className?: string
}) {
  const { icon: Icon, className: colorClass } = config[level]
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${colorClass} ${className}`}
    >
      <Icon size={13} strokeWidth={2} aria-hidden="true" />
      <span>{RISK_LABELS[level]}</span>
      {score !== undefined && score !== null && (
        <span className="border-l border-current/25 pl-1.5 tabular-nums">{Math.round(score)}</span>
      )}
      {showRange && <span className="text-[10px] font-normal opacity-75">{RISK_DESCRIPTIONS[level]}</span>}
    </span>
  )
}
