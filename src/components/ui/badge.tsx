import type { Level } from '../../lib/risk'
import { LEVEL_LABEL } from '../../lib/risk'

const STYLE: Record<Level, string> = {
  low: 'bg-teal/15 text-teal border-teal/40',
  medium: 'bg-amber/15 text-amber border-amber/40',
  high: 'bg-sunrise/20 text-sunrise border-sunrise/60',
}

export function LevelBadge({ level, score }: { level: Level; score?: number }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${STYLE[level]}`}>
      {score !== undefined && <span className="tabular-nums">{score}</span>}
      {LEVEL_LABEL[level]}
    </span>
  )
}
