import { Link } from 'react-router-dom'
import { ArrowRight, BrainCircuit, CheckCircle2, FlaskConical, ShieldCheck, UserCheck } from 'lucide-react'
import { Panel } from '../components/ui/Panel'

const principles = [
  {
    icon: UserCheck,
    title: 'Для аналитика банка',
    text: 'TRACE Lite — рабочее пространство для изучения подозрительных финансовых операций и выбора приоритетов проверки.',
  },
  {
    icon: BrainCircuit,
    title: 'Риск-скор — ориентир',
    text: 'Оценка от 0 до 100 помогает расставить операции по приоритету. Это не доказательство мошенничества и не вероятность в процентах.',
  },
  {
    icon: ShieldCheck,
    title: 'Решение за человеком',
    text: 'Приложение не блокирует счета и не выносит обвинительных решений. Окончательное решение всегда принимает аналитик.',
  },
  {
    icon: FlaskConical,
    title: 'Только вымышленные данные',
    text: 'Демонстрационный набор создан специально для проверки интерфейса. Не используйте реальные персональные или банковские данные.',
  },
]

export function AboutPage() {
  return (
    <div className="page-enter space-y-6">
      <div className="max-w-3xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">О проекте</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-primary sm:text-3xl">Спокойный инструмент для внимательной проверки</h2>
        <p className="mt-3 text-sm leading-6 text-secondary">
          TRACE Lite показывает данные анализа в понятном виде: операции, оценки, объяснения, счета и их связи. Это frontend-прототип, а не автономная система обнаружения мошенничества.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {principles.map((principle) => {
          const Icon = principle.icon
          return (
            <Panel key={principle.title} bodyClassName="p-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent/25 bg-accent/10 text-accent"><Icon size={18} /></div>
              <h3 className="mt-4 text-sm font-semibold text-primary">{principle.title}</h3>
              <p className="mt-2 text-sm leading-6 text-secondary">{principle.text}</p>
            </Panel>
          )
        })}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel title="Что реализовано во фронтенде" bodyClassName="p-5">
          <ul className="space-y-3">
            {[
              'Навигация, таблицы, фильтры и детали операций и счетов.',
              'Отдельный демо-режим с явно вымышленными fixtures.',
              'Интерактивный граф React Flow и текстовое представление связей.',
              'Типизированный API-слой и состояния загрузки, обработки и ошибок.',
            ].map((item) => <li key={item} className="flex gap-2.5 text-sm leading-6 text-secondary"><CheckCircle2 size={16} className="mt-1 shrink-0 text-accent" />{item}</li>)}
          </ul>
        </Panel>
        <Panel title="Что останется за backend" bodyClassName="p-5">
          <ul className="space-y-3">
            {[
              'Проверка CSV и запуск настоящего алгоритма анализа.',
              'Расчёт риска операций и счетов, а также текстовых объяснений.',
              'Поиск цепочек и формирование results.csv с колонками transaction_id,risk_score.',
              'Хранение результатов и предоставление их через API.',
            ].map((item) => <li key={item} className="flex gap-2.5 text-sm leading-6 text-secondary"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-risk-medium" />{item}</li>)}
          </ul>
        </Panel>
      </div>

      <Panel title="Предлагаемый API-контракт" description="Контракт описан в README и пока не означает существующий backend" bodyClassName="p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            ['POST', '/api/analyses'],
            ['GET', '/api/analyses/{analysisId}'],
            ['GET', '/api/analyses/{analysisId}/transactions'],
            ['GET', '/api/analyses/{analysisId}/accounts'],
            ['GET', '/api/analyses/{analysisId}/graph'],
            ['GET', '/api/analyses/{analysisId}/results.csv'],
          ].map(([method, path]) => (
            <div key={path} className="flex items-center gap-3 rounded-lg border border-line bg-canvas/40 px-3 py-2.5"><span className="w-10 text-[10px] font-bold text-accent">{method}</span><code className="break-all text-[11px] text-secondary">{path}</code></div>
          ))}
        </div>
        <Link to="/" className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-accent hover:text-[var(--accent-hover)]">Перейти к загрузке <ArrowRight size={14} /></Link>
      </Panel>

      <div className="flex flex-wrap gap-3">
        <Link to="/" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-accent bg-accent px-4 py-2 text-sm font-semibold text-[#082B27] hover:bg-[var(--accent-hover)]">Открыть рабочее пространство <ArrowRight size={15} /></Link>
      </div>
    </div>
  )
}
