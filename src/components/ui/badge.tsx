import type { Level } from '../../lib/risk'
import { LEVEL_LABEL } from '../../lib/risk'

const STYLE: Record<Level, string> = {
  low: 'bg-forest text-sage border-moss',
  medium: 'bg-moss/30 text-mint border-mint/60',
  high: 'bg-sage text-ink border-sage font-semibold',
}

export function LevelBadge({ level, score }: { level: Level; score?: number }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${STYLE[level]}`}>
      {score !== undefined && <span className="tabular-nums">{score}</span>}
      {LEVEL_LABEL[level]}
    </span>
  )
}
