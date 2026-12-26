import type { ReactNode } from 'react'

export function Card({ title, hint, children }: { title?: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-cobalt/30 bg-navy/60 p-5">
      {title && <h2 className="text-base font-semibold text-white">{title}</h2>}
      {hint && <p className="mt-1 text-sm text-fog">{hint}</p>}
      <div className={title || hint ? 'mt-4' : ''}>{children}</div>
    </section>
  )
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-cobalt/30 bg-deep/70 px-4 py-3">
      <p className="text-xs text-fog">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums text-white">{value}</p>
    </div>
  )
}
