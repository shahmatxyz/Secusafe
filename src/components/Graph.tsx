import { useMemo } from 'react'
import type { Dataset } from '../lib/risk'

const W = 640
const H = 420
const CX = W / 2
const CY = H / 2

const NODE_COLOR = {
  low: '#2ec4b6',
  medium: '#ffbf69',
  high: '#ff9f1c',
} as const

type Props = {
  data: Dataset
  focus: string
  onFocus: (id: string) => void
}

/** Граф счёта: сам счёт в центре и соседи на один шаг, стрелки показывают направление денег. */
export function Graph({ data, focus, onFocus }: Props) {
  const layout = useMemo(() => {
    const acc = data.accounts.get(focus)
    if (!acc) return null
    const incoming = new Set<string>()
    const outgoing = new Set<string>()
    for (const t of data.txs) {
      if (t.receiver === focus) incoming.add(t.sender)
      if (t.sender === focus) outgoing.add(t.receiver)
    }
    const neighbors = [...new Set([...incoming, ...outgoing])]
      .sort((a, b) => (data.accounts.get(b)?.score ?? 0) - (data.accounts.get(a)?.score ?? 0))
      .slice(0, 14)

    const nodes = neighbors.map((id, i) => {
      const angle = (2 * Math.PI * i) / neighbors.length - Math.PI / 2
      return { id, x: CX + Math.cos(angle) * 170, y: CY + Math.sin(angle) * 150 }
    })
    const pos = new Map(nodes.map((n) => [n.id, n]))
    pos.set(focus, { id: focus, x: CX, y: CY })

    const edges = data.txs
      .filter((t) => (t.sender === focus || t.receiver === focus) && pos.has(t.sender) && pos.has(t.receiver))
      .map((t) => ({ key: t.id, from: pos.get(t.sender)!, to: pos.get(t.receiver)!, score: t.score, amount: t.amount, id: t.id }))
    return { nodes, edges, focusAcc: acc }
  }, [data, focus])

  if (!layout) return <p className="text-sm text-fog">Выберите счёт, чтобы увидеть его связи.</p>

  const { nodes, edges, focusAcc } = layout
  const color = (id: string) => NODE_COLOR[data.accounts.get(id)?.level ?? 'low']

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl bg-deep/70" role="img" aria-label={`Связи счёта ${focus}`}>
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="22" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#7d8597" />
          </marker>
          <marker id="arrow-hot" viewBox="0 0 10 10" refX="22" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#ff9f1c" />
          </marker>
        </defs>
        {edges.map((e) => {
          const hot = e.score >= 70
          return (
            <line
              key={e.key}
              x1={e.from.x}
              y1={e.from.y}
              x2={e.to.x}
              y2={e.to.y}
              stroke={hot ? '#ff9f1c' : '#5c677d'}
              strokeWidth={hot ? 2.5 : 1.5}
              markerEnd={hot ? 'url(#arrow-hot)' : 'url(#arrow)'}
            >
              <title>{`${e.id}: ${e.amount.toLocaleString('ru-RU')} ₸, скор ${e.score}`}</title>
            </line>
          )
        })}
        {nodes.map((n) => (
          <g key={n.id} onClick={() => onFocus(n.id)} className="cursor-pointer">
            <circle cx={n.x} cy={n.y} r={11} fill={color(n.id)} stroke="#001233" strokeWidth={2} />
            <text x={n.x} y={n.y + 26} textAnchor="middle" fontSize="10" fill="#cbf3f0">
              {n.id}
            </text>
          </g>
        ))}
        <g>
          <circle cx={CX} cy={CY} r={16} fill={color(focus)} stroke="#ffffff" strokeWidth={2.5} />
          <text x={CX} y={CY + 32} textAnchor="middle" fontSize="12" fontWeight="600" fill="#ffffff">
            {focus}
          </text>
        </g>
      </svg>
      <p className="mt-3 text-xs text-fog">
        Цвет узла — уровень риска счёта. Оранжевые стрелки — переводы с оценкой 70 и выше. Нажмите на соседний счёт, чтобы перейти к нему.
      </p>
      <p className="mt-1 text-xs text-fog">
        Входящих: {focusAcc.incoming}, исходящих: {focusAcc.outgoing}, соседей показано: {nodes.length}
      </p>
    </div>
  )
}
