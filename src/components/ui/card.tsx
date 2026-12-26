import type { ReactNode } from 'react'

export function Card({ title, hint, children }: { title?: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-moss/30 bg-forest/60 p-5">
      {title && <h2 className="text-base font-semibold text-mint">{title}</h2>}
      {hint && <p className="mt-1 text-sm text-sage">{hint}</p>}
      <div className={title || hint ? 'mt-4' : ''}>{children}</div>
    </section>
  )
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-moss/30 bg-ink/70 px-4 py-3">
      <p className="text-xs text-sage">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums text-mint">{value}</p>
    </div>
  )
}
