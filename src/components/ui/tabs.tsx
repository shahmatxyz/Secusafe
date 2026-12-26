import type { ReactNode } from 'react'

type Tab<T extends string> = { id: T; label: string }

type Props<T extends string> = {
  tabs: Tab<T>[]
  value: T
  onChange: (value: T) => void
  children: ReactNode
}

export function Tabs<T extends string>({ tabs, value, onChange, children }: Props<T>) {
  return (
    <div>
      <div role="tablist" className="inline-flex gap-1 rounded-xl border border-cobalt/40 bg-navy/70 p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={value === t.id}
            onClick={() => onChange(t.id)}
            className={[
              'rounded-lg px-4 py-2 text-sm font-medium transition',
              value === t.id ? 'bg-azure text-white shadow' : 'text-fog hover:text-white',
            ].join(' ')}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="mt-6">{children}</div>
    </div>
  )
}
