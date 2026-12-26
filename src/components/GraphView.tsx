import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { ArrowRight, Maximize2, MousePointer2, Network } from 'lucide-react'
import type { Account, GraphData, GraphNode } from '../types/analysis'
import { formatMoney, RISK_LABELS } from '../utils/format'
import { RiskBadge } from './ui/RiskBadge'
import { Panel } from './ui/Panel'

const riskColors = {
  low: '#70D9AD',
  medium: '#FFC46B',
  high: '#FF8D8D',
} as const

function colorForLevel(level: GraphNode['riskLevel']): string {
  return level ? riskColors[level] : '#91A3B4'
}

function GraphCanvas({
  graph,
  accounts,
  focusAccount,
  onFocusAccount,
}: {
  graph: GraphData
  accounts: Account[]
  focusAccount: string
  onFocusAccount: (accountId: string) => void
}) {
  const { fitView } = useReactFlow()
  const accountMap = useMemo(() => new Map(accounts.map((account) => [account.accountId, account])), [accounts])
  const chainTransactionIds = useMemo(
    () => new Set(graph.chains?.flatMap((chain) => chain.transactionIds) ?? []),
    [graph.chains],
  )
  const [selectedNodeId, setSelectedNodeId] = useState(focusAccount)
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null)

  const flowNodes = useMemo<Node[]>(() => {
    return graph.nodes.map((node, index) => {
      const account = accountMap.get(node.accountId)
      const level = account?.riskLevel ?? node.riskLevel
      const score = account?.riskScore ?? node.riskScore
      const color = colorForLevel(level)
      const isFocus = node.accountId === focusAccount
      const angle = (index / Math.max(graph.nodes.length - 1, 1)) * Math.PI * 2 - Math.PI / 2
      const position = isFocus
        ? { x: 0, y: 0 }
        : { x: Math.cos(angle) * 310, y: Math.sin(angle) * 245 }
      return {
        id: node.accountId,
        position,
        data: {
          label: (
            <div className="graph-node-label">
              <div className="flex items-center justify-between gap-3">
                <span className="truncate font-mono text-[11px] font-semibold text-primary">{node.accountId}</span>
                <span className="text-xs font-bold tabular-nums" style={{ color }}>{score ?? '—'}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 text-[10px]" style={{ color }}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
                {level ? RISK_LABELS[level] : 'Уровень не предоставлен'}
              </div>
            </div>
          ),
        },
        style: {
          width: 190,
          padding: 11,
          border: `1px solid ${isFocus ? '#62D6C2' : color}`,
          borderRadius: 10,
          background: '#192633',
          color: '#F2F6FA',
          boxShadow: isFocus ? '0 0 0 2px rgba(98, 214, 194, 0.14)' : 'none',
        },
        className: 'graph-account-node',
      }
    })
  }, [graph.nodes, accountMap, focusAccount])

  const flowEdges = useMemo<Edge[]>(() => {
    const nodeIds = new Set(graph.nodes.map((node) => node.accountId))
    return graph.edges
      .filter((edge) => nodeIds.has(edge.sourceAccountId) && nodeIds.has(edge.targetAccountId))
      .map((edge) => {
        const inChain = chainTransactionIds.has(edge.transactionId)
        const color = inChain ? '#62D6C2' : '#718596'
        return {
          id: edge.edgeId,
          source: edge.sourceAccountId,
          target: edge.targetAccountId,
          type: 'smoothstep',
          label: edge.transactionId.replace('DEMO-', ''),
          labelStyle: { fill: '#B6C4D1', fontSize: 9, fontWeight: 600 },
          labelBgStyle: { fill: '#121D29', fillOpacity: 0.92 },
          labelBgPadding: [5, 3] as [number, number],
          style: { stroke: color, strokeWidth: inChain ? 2.5 : 1.4 },
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 18, height: 18 },
          className: inChain ? 'graph-chain-edge' : '',
        }
      })
  }, [graph.edges, graph.nodes, chainTransactionIds])

  const [nodes, setNodes, onNodesChange] = useNodesState(flowNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(flowEdges)

  useEffect(() => {
    setNodes(flowNodes)
    setEdges(flowEdges)
    setSelectedNodeId(focusAccount)
    setSelectedEdgeId(null)
    const timer = window.setTimeout(() => void fitView({ padding: 0.2 }), 0)
    return () => window.clearTimeout(timer)
  }, [flowNodes, flowEdges, focusAccount, fitView, setNodes, setEdges])

  const selectNode = (accountId: string) => {
    setSelectedNodeId(accountId)
    setSelectedEdgeId(null)
    setNodes((current) => current.map((node) => ({ ...node, selected: node.id === accountId })))
    setEdges((current) => current.map((edge) => ({ ...edge, selected: false })))
  }

  const selectEdge = (edgeId: string) => {
    setSelectedEdgeId(edgeId)
    setSelectedNodeId('')
    setNodes((current) => current.map((node) => ({ ...node, selected: false })))
    setEdges((current) => current.map((edge) => ({ ...edge, selected: edge.id === edgeId })))
  }

  const selectedGraphNode = graph.nodes.find((node) => node.accountId === selectedNodeId)
  const selectedAccount = accountMap.get(selectedNodeId)
  const selectedEdge = graph.edges.find((edge) => edge.edgeId === selectedEdgeId)
  const selectedLevel = selectedAccount?.riskLevel ?? selectedGraphNode?.riskLevel ?? null
  const selectedScore = selectedAccount?.riskScore ?? selectedGraphNode?.riskScore ?? null

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="relative h-[480px] w-full bg-canvas sm:h-[540px]">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={(_, node) => selectNode(node.id)}
            onEdgeClick={(_, edge) => selectEdge(edge.id)}
            fitView
            fitViewOptions={{ padding: 0.2 }}
            minZoom={0.25}
            maxZoom={2}
            nodesConnectable={false}
            deleteKeyCode={null}
            colorMode="dark"
            aria-label={`Граф связей счёта ${focusAccount}`}
          >
            <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="#2D3D4D" />
            <Controls showInteractive={false} position="bottom-left" />
          </ReactFlow>
          <button
            type="button"
            onClick={() => void fitView({ padding: 0.2 })}
            className="absolute right-3 top-3 z-10 inline-flex items-center gap-2 rounded-lg border border-line bg-surface-raised px-3 py-2 text-xs font-semibold text-secondary shadow-lg hover:border-accent/50 hover:text-accent"
          >
            <Maximize2 size={14} /> Вписать в экран
          </button>
          {graph.edges.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
              <div className="max-w-sm rounded-xl border border-line bg-surface px-5 py-4 text-center shadow-xl">
                <Network size={22} className="mx-auto text-muted" />
                <p className="mt-3 text-sm font-semibold text-primary">Связей для этого счёта нет</p>
                <p className="mt-2 text-xs leading-5 text-muted">API не вернул рёбер для выбранной глубины. Попробуйте другой счёт или измените глубину.</p>
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-4 py-3 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-risk-low" /> Низкий</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-risk-medium" /> Средний</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-risk-high" /> Высокий</span>
          <span className="inline-flex items-center gap-1.5"><ArrowRight size={13} /> Направление перевода</span>
          {graph.chains && graph.chains.length > 0 && <span className="inline-flex items-center gap-1.5 text-accent"><span className="h-0.5 w-4 bg-accent" /> Цепочка из источника данных</span>}
        </div>
      </div>

      <aside className="space-y-4">
        <Panel title="Выбранный элемент" bodyClassName="p-4">
          {selectedEdge ? (
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted">Перевод</p>
              <p className="mt-2 break-all font-mono text-sm font-semibold text-accent">{selectedEdge.transactionId}</p>
              <p className="mt-3 break-all text-xs leading-5 text-secondary">{selectedEdge.sourceAccountId} <ArrowRight size={12} className="inline" /> {selectedEdge.targetAccountId}</p>
              <p className="mt-3 text-sm font-semibold text-primary">{formatMoney(selectedEdge.amount)}</p>
              <p className="mt-1 text-xs text-muted">Риск операции: {selectedEdge.riskScore ?? '—'}</p>
              <Link to={`/transactions/${encodeURIComponent(selectedEdge.transactionId)}`} className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-accent">Открыть операцию <ArrowRight size={13} /></Link>
            </div>
          ) : selectedGraphNode || selectedAccount ? (
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-muted">Счёт</p>
                  <p className="mt-2 break-all font-mono text-sm font-semibold text-primary">{selectedNodeId}</p>
                </div>
                {selectedLevel && <RiskBadge level={selectedLevel} score={selectedScore} />}
              </div>
              {!selectedLevel && <p className="mt-3 text-xs text-muted">Уровень риска не предоставлен.</p>}
              <div className="mt-4 flex flex-wrap gap-3">
                <Link to={`/accounts/${encodeURIComponent(selectedNodeId)}`} className="text-xs font-semibold text-accent">Детали счёта</Link>
                <button type="button" onClick={() => onFocusAccount(selectedNodeId)} className="text-xs font-semibold text-secondary hover:text-accent">Сделать центром</button>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2 text-xs leading-5 text-muted"><MousePointer2 size={16} className="mt-0.5 shrink-0" />Выберите узел или перевод на графе.</div>
          )}
        </Panel>

        <Panel title="Текстовое представление связей" description="Направление: отправитель → получатель" bodyClassName="p-3">
          {graph.edges.length === 0 ? (
            <p className="px-1 py-2 text-xs text-muted">Связей нет.</p>
          ) : (
            <ul className="max-h-64 space-y-1 overflow-y-auto pr-1">
              {graph.edges.map((edge) => (
                <li key={edge.edgeId}>
                  <button
                    type="button"
                    onClick={() => selectEdge(edge.edgeId)}
                    className={`w-full rounded-lg px-2.5 py-2 text-left text-[11px] leading-5 transition-colors hover:bg-raised ${selectedEdgeId === edge.edgeId ? 'bg-raised text-accent' : 'text-secondary'}`}
                  >
                    <span className="block break-all">{edge.sourceAccountId} <ArrowRight size={11} className="inline" /> {edge.targetAccountId}</span>
                    <span className="mt-0.5 block text-muted">{edge.transactionId} · {formatMoney(edge.amount)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </aside>
    </div>
  )
}

export function GraphView(props: {
  graph: GraphData
  accounts: Account[]
  focusAccount: string
  onFocusAccount: (accountId: string) => void
}) {
  return (
    <ReactFlowProvider>
      <GraphCanvas {...props} />
    </ReactFlowProvider>
  )
}
