import { useMemo, useState } from 'react'
import { FileDropzone } from './components/ui/file-dropzone'
import { Tabs } from './components/ui/tabs'
import { Card, Stat } from './components/ui/card'
import { LevelBadge } from './components/ui/badge'
import { Graph } from './components/Graph'
import { analyze, parseCsv, type Dataset, type ScoredTx } from './lib/risk'

type TabId = 'data' | 'risks' | 'graph'

const TABS: { id: TabId; label: string }[] = [
  { id: 'data', label: 'Данные' },
  { id: 'risks', label: 'Риски' },
  { id: 'graph', label: 'Граф' },
]

const fmt = (n: number) => n.toLocaleString('ru-RU', { maximumFractionDigits: 0 })

export default function App() {
  const [data, setData] = useState<Dataset | null>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState<TabId>('data')
  const [onlyHigh, setOnlyHigh] = useState(false)
  const [marked, setMarked] = useState<Set<string>>(new Set())
  const [focus, setFocus] = useState<string>('')

  const loadText = (text: string, name: string) => {
    const parsed = parseCsv(text)
    if ('error' in parsed) {
      setError(parsed.error)
      return
    }
    const result = analyze(parsed.txs)
    setData(result)
    setFileName(name)
    setError(null)
    setMarked(new Set())
    const top = [...result.accounts.values()].sort((a, b) => b.score - a.score)[0]
    setFocus(top?.id ?? '')
  }

  const onFile = async (file: File) => {
    setLoading(true)
    try {
      loadText(await file.text(), file.name)
    } catch {
      setError('Не удалось прочитать файл.')
    } finally {
      setLoading(false)
    }
  }

  const loadDemo = async () => {
    setLoading(true)
    try {
      const res = await fetch('/transactions.csv')
      if (!res.ok) throw new Error('demo')
      loadText(await res.text(), 'transactions.csv (демо)')
    } catch {
      setError('Демо-файл не загрузился. Попробуйте загрузить CSV вручную.')
    } finally {
      setLoading(false)
    }
  }

  const risky = useMemo(() => {
    if (!data) return []
    return data.txs
      .filter((t) => (onlyHigh ? t.score >= 70 : t.score > 0))
      .sort((a, b) => b.score - a.score)
  }, [data, onlyHigh])

  const chains = useMemo(() => (data ? data.txs.filter((t) => t.transit).slice(0, 12) : []), [data])

  const accountList = useMemo(() => {
    if (!data) return []
    return [...data.accounts.values()].sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
  }, [data])

  const toggleMark = (id: string) =>
    setMarked((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <div className="min-h-screen">
      <header className="border-b border-cobalt/30 bg-deep/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div>
            <p className="text-lg font-semibold text-white">TRACE Lite</p>
            <p className="text-xs text-fog">Помощник аналитика: подсказывает, где проверить внимательнее</p>
          </div>
          <span className="rounded-full border border-teal/40 px-3 py-1 text-xs text-teal">Вымышленные данные</span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        <section className="grid gap-6 md:grid-cols-[1fr_1.2fr]">
          <div className="space-y-4">
            <h1 className="text-2xl font-semibold text-white">Загрузите выгрузку транзакций</h1>
            <p className="text-sm leading-relaxed text-fog">
              Система считает риск-скор от 0 до 100 для каждой операции и каждого счёта, а причины показывает текстом.
              Решение о проверке принимает аналитик.
            </p>
            <button
              onClick={loadDemo}
              disabled={loading}
              className="rounded-xl bg-azure px-4 py-2 text-sm font-medium text-white transition hover:bg-cobalt disabled:opacity-50"
            >
              Загрузить демо-файл (1000 операций)
            </button>
          </div>
          <FileDropzone onFile={onFile} disabled={loading} />
        </section>

        {error && (
          <div role="alert" className="rounded-xl border border-sunrise/50 bg-sunrise/10 px-4 py-3 text-sm text-sunrise">
            {error}
          </div>
        )}

        {data && (
          <>
            <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Файл" value={fileName ?? ''} />
              <Stat label="Операций" value={fmt(data.txs.length)} />
              <Stat label="Счетов" value={fmt(data.accounts.size)} />
              <Stat label="Общая сумма, ₸" value={fmt(data.totalAmount)} />
            </section>

            <Tabs tabs={TABS} value={tab} onChange={setTab}>
              {tab === 'data' && <DataTab data={data} />}

              {tab === 'risks' && (
                <Card
                  title="Операции по убыванию риска"
                  hint="Скор — подсказка, где посмотреть внимательнее. Это не обвинение. Отметьте операцию, если её нужно проверить."
                >
                  <div className="mb-4 flex items-center justify-between gap-4 text-sm">
                    <label className="flex items-center gap-2 text-fog">
                      <input type="checkbox" checked={onlyHigh} onChange={(e) => setOnlyHigh(e.target.checked)} className="accent-azure" />
                      Только высокий риск (70 и выше)
                    </label>
                    <span className="text-fog">Отмечено для проверки: {marked.size}</span>
                  </div>
                  <RiskTable rows={risky.slice(0, 200)} marked={marked} onToggle={toggleMark} onAccount={(id) => { setFocus(id); setTab('graph') }} />
                  {risky.length > 200 && <p className="mt-3 text-xs text-fog">Показаны первые 200 из {risky.length}.</p>}
                </Card>
              )}

              {tab === 'graph' && (
                <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
                  <Card title="Счета" hint="Сортировка по риску. Выберите счёт, чтобы увидеть его связи.">
                    <select
                      value={focus}
                      onChange={(e) => setFocus(e.target.value)}
                      className="mb-4 w-full rounded-lg border border-cobalt/50 bg-deep px-3 py-2 text-sm text-white"
                      aria-label="Выбор счёта"
                    >
                      {accountList.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.id} — риск {a.score} ({a.level === 'high' ? 'высокий' : a.level === 'medium' ? 'средний' : 'низкий'})
                        </option>
                      ))}
                    </select>
                    {data.accounts.get(focus) && (
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-2">
                          <span className="text-fog">Оценка счёта:</span>
                          <LevelBadge level={data.accounts.get(focus)!.level} score={data.accounts.get(focus)!.score} />
                        </div>
                        <ul className="list-disc space-y-1 pl-5 text-fog">
                          {data.accounts.get(focus)!.reasons.length === 0 && <li>Признаков риска не найдено</li>}
                          {data.accounts.get(focus)!.reasons.map((r, i) => (
                            <li key={i} className="text-white/90">{r.text}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <h3 className="mb-2 mt-6 text-sm font-medium text-white">Цепочки посредников</h3>
                    {chains.length === 0 && <p className="text-sm text-fog">Транзитных переводов не найдено.</p>}
                    <ul className="space-y-2 text-sm">
                      {chains.map((t) => (
                        <li key={t.id}>
                          <button onClick={() => setFocus(t.receiver)} className="text-left text-fog hover:text-white">
                            {t.sender} → <span className="text-sunrise">{t.receiver}</span>, {fmt(t.amount)} ₸, риск {t.score}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </Card>
                  <Card title={`Связи счёта ${focus}`}>
                    <Graph data={data} focus={focus} onFocus={setFocus} />
                  </Card>
                </div>
              )}
            </Tabs>
          </>
        )}

        {!data && !error && (
          <p className="text-sm text-fog">Файл не загружен. Можно начать с демо-файла.</p>
        )}
      </main>

      <footer className="border-t border-cobalt/20 py-6 text-center text-xs text-fog">
        Прототип для QUATATHON 2027. Все данные вымышленные.
      </footer>
    </div>
  )
}

function DataTab({ data }: { data: Dataset }) {
  const rows = data.txs.slice(0, 100)
  return (
    <Card title="Транзакции" hint={`Первые ${rows.length} из ${data.txs.length} операций, по времени.`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-fog">
            <tr>
              <th className="py-2 pr-3">ID</th>
              <th className="py-2 pr-3">Время</th>
              <th className="py-2 pr-3">Отправитель</th>
              <th className="py-2 pr-3">Получатель</th>
              <th className="py-2 pr-3 text-right">Сумма, ₸</th>
              <th className="py-2 pr-3">Канал</th>
              <th className="py-2">Город</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id} className="border-t border-cobalt/20 text-white/90">
                <td className="py-2 pr-3 tabular-nums">{t.id}</td>
                <td className="py-2 pr-3 tabular-nums">{t.ts.toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}</td>
                <td className="py-2 pr-3">{t.sender}</td>
                <td className="py-2 pr-3">{t.receiver}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{fmt(t.amount)}</td>
                <td className="py-2 pr-3">{t.channel}</td>
                <td className="py-2">{t.city}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

function RiskTable({
  rows,
  marked,
  onToggle,
  onAccount,
}: {
  rows: ScoredTx[]
  marked: Set<string>
  onToggle: (id: string) => void
  onAccount: (id: string) => void
}) {
  if (rows.length === 0) return <p className="text-sm text-fog">Нет операций, которые подпадают под фильтр.</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="text-xs uppercase tracking-wide text-fog">
          <tr>
            <th className="py-2 pr-3">Риск</th>
            <th className="py-2 pr-3">Операция</th>
            <th className="py-2 pr-3">Счета</th>
            <th className="py-2 pr-3 text-right">Сумма, ₸</th>
            <th className="py-2 pr-3">Причины</th>
            <th className="py-2"></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id} className="border-t border-cobalt/20 align-top text-white/90">
              <td className="py-2 pr-3"><LevelBadge level={t.level} score={t.score} /></td>
              <td className="py-2 pr-3 tabular-nums">
                {t.id}
                <div className="text-xs text-fog">{t.ts.toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}</div>
              </td>
              <td className="py-2 pr-3">
                <button onClick={() => onAccount(t.sender)} className="hover:text-azure">{t.sender}</button>
                {' → '}
                <button onClick={() => onAccount(t.receiver)} className="hover:text-azure">{t.receiver}</button>
              </td>
              <td className="py-2 pr-3 text-right tabular-nums">{fmt(t.amount)}</td>
              <td className="py-2 pr-3">
                {t.reasons.length === 0 ? (
                  <span className="text-fog">—</span>
                ) : (
                  <ul className="list-disc space-y-0.5 pl-4 text-fog">
                    {t.reasons.map((r, i) => (
                      <li key={i}>{r.text}</li>
                    ))}
                  </ul>
                )}
              </td>
              <td className="py-2">
                <button
                  onClick={() => onToggle(t.id)}
                  className={[
                    'whitespace-nowrap rounded-lg border px-3 py-1 text-xs transition',
                    marked.has(t.id) ? 'border-teal bg-teal/15 text-teal' : 'border-cobalt/50 text-fog hover:text-white',
                  ].join(' ')}
                >
                  {marked.has(t.id) ? 'Отмечено' : 'Отметить для проверки'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
