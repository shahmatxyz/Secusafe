export type Tx = {
  id: string
  ts: Date
  hour: number
  sender: string
  receiver: string
  amount: number
  channel: string
  city: string
  ageDays: number
}

export type Reason = { rule: string; text: string; points: number }

export type ScoredTx = Tx & { score: number; level: Level; reasons: Reason[]; transit: boolean }

export type Level = 'low' | 'medium' | 'high'

export type Dataset = {
  txs: ScoredTx[]
  accounts: Map<string, AccountInfo>
  totalAmount: number
}

export type AccountInfo = {
  id: string
  incoming: number
  outgoing: number
  volume: number
  score: number
  level: Level
  reasons: Reason[]
  neighbors: Set<string>
}

export const REQUIRED_COLUMNS = [
  'transaction_id',
  'timestamp',
  'sender_account',
  'receiver_account',
  'amount',
  'channel',
  'city',
  'sender_account_age_days',
] as const

export function levelOf(score: number): Level {
  if (score >= 70) return 'high'
  if (score >= 40) return 'medium'
  return 'low'
}

export const LEVEL_LABEL: Record<Level, string> = {
  low: 'низкий',
  medium: 'средний',
  high: 'высокий',
}

const MIN = 60_000

/** Разбор CSV. Возвращает строки или текст ошибки. */
export function parseCsv(text: string): { txs: Tx[] } | { error: string } {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim() !== '')
  if (lines.length < 2) return { error: 'Файл пустой или в нём нет строк с данными.' }

  const header = lines[0].split(',').map((h) => h.trim())
  const missing = REQUIRED_COLUMNS.filter((c) => !header.includes(c))
  if (missing.length > 0) {
    return { error: `В файле не хватает колонок: ${missing.join(', ')}.` }
  }
  const idx = Object.fromEntries(REQUIRED_COLUMNS.map((c) => [c, header.indexOf(c)])) as Record<
    (typeof REQUIRED_COLUMNS)[number],
    number
  >

  const txs: Tx[] = []
  const bad: number[] = []
  lines.slice(1).forEach((line, i) => {
    const cells = line.split(',').map((c) => c.trim())
    const ts = new Date(cells[idx.timestamp].replace(' ', 'T'))
    const amount = Number(cells[idx.amount])
    const age = Number(cells[idx.sender_account_age_days])
    if (Number.isNaN(ts.getTime()) || !Number.isFinite(amount) || !Number.isFinite(age)) {
      bad.push(i + 2)
      return
    }
    txs.push({
      id: cells[idx.transaction_id],
      ts,
      hour: ts.getHours(),
      sender: cells[idx.sender_account],
      receiver: cells[idx.receiver_account],
      amount,
      channel: cells[idx.channel],
      city: cells[idx.city],
      ageDays: age,
    })
  })

  if (txs.length === 0) return { error: 'Ни одна строка не прочитана: проверьте формат дат и сумм.' }
  if (bad.length > 0) {
    // Битые строки пропускаем, но не роняем приложение.
    console.warn(`Пропущено строк с ошибкой: ${bad.length}`)
  }
  return { txs }
}

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))]
}

/** Считает риск-скор каждой операции и агрегирует по счетам. */
export function analyze(input: Tx[]): Dataset {
  const txs = [...input].sort((a, b) => a.ts.getTime() - b.ts.getTime())

  // Средняя сумма исходящих переводов по каждому отправителю.
  const sentBy = new Map<string, number[]>()
  for (const t of txs) {
    const list = sentBy.get(t.sender) ?? []
    list.push(t.amount)
    sentBy.set(t.sender, list)
  }
  const avgSent = new Map<string, number>()
  for (const [acc, list] of sentBy) {
    avgSent.set(acc, list.reduce((s, v) => s + v, 0) / list.length)
  }
  const bigAmount = percentile(
    txs.map((t) => t.amount),
    0.9,
  )

  const reasons = new Map<string, Reason[]>()
  const add = (id: string, r: Reason) => {
    const list = reasons.get(id) ?? []
    list.push(r)
    reasons.set(id, list)
  }

  for (const t of txs) {
    // 1. Сумма заметно выше обычной для отправителя.
    const avg = avgSent.get(t.sender) ?? 0
    const sentCount = sentBy.get(t.sender)?.length ?? 0
    if (sentCount >= 3 && avg > 0 && t.amount / avg >= 4) {
      add(t.id, {
        rule: 'amount',
        text: `сумма в ${Math.round(t.amount / avg)} раз выше обычной для счёта ${t.sender}`,
        points: 30,
      })
    }

    // 2. Ночная операция (00:00–04:59).
    if (t.hour < 5) {
      add(t.id, {
        rule: 'night',
        text: `перевод в ${String(t.hour).padStart(2, '0')}:${t.ts.getMinutes().toString().padStart(2, '0')} ночью`,
        points: 15,
      })
    }

    // 3. Новый счёт сразу отправляет крупную сумму.
    if (t.ageDays <= 30 && t.amount >= bigAmount) {
      add(t.id, {
        rule: 'new-account',
        text: `счёт существует ${t.ageDays} дн., а сумма входит в топ-10% операций`,
        points: 25,
      })
    }

    // 4. Сумма чуть ниже круглого порога 50 000 ₸.
    const rem = t.amount % 50_000
    if (t.amount >= 10_000 && rem >= 48_000 && rem < 50_000) {
      add(t.id, {
        rule: 'threshold',
        text: `сумма ${t.amount.toLocaleString('ru-RU')} ₸ чуть ниже порога 50 000 ₸`,
        points: 20,
      })
    }
  }

  // 5. Транзит: счёт получил деньги и почти сразу переслал ≥70% дальше.
  const outByAccount = new Map<string, Tx[]>()
  for (const t of txs) {
    const list = outByAccount.get(t.sender) ?? []
    list.push(t)
    outByAccount.set(t.sender, list)
  }
  const transit = new Set<string>()
  for (const t of txs) {
    const next = (outByAccount.get(t.receiver) ?? []).filter((o) => {
      const dt = o.ts.getTime() - t.ts.getTime()
      return dt >= 0 && dt <= 60 * MIN && o.amount >= 0.7 * t.amount && o.receiver !== t.sender
    })
    if (next.length > 0) {
      transit.add(t.id)
      const minutes = Math.round((next[0].ts.getTime() - t.ts.getTime()) / MIN)
      const pct = Math.round((next[0].amount / t.amount) * 100)
      add(t.id, {
        rule: 'transit',
        text: `счёт ${t.receiver} переслал ${pct}% суммы через ${minutes} мин.`,
        points: 30,
      })
    }
  }

  // 6. Свой признак: один счёт за два часа проводит операции из разных городов.
  // В списке условия такого признака нет. Может указывать на чужой доступ к счёту,
  // поэтому признак только добавляет баллы и не решает за человека.
  const bySender = new Map<string, Tx[]>()
  for (const t of txs) {
    const list = bySender.get(t.sender) ?? []
    list.push(t)
    bySender.set(t.sender, list)
  }
  for (const list of bySender.values()) {
    for (const t of list) {
      const other = list.find(
        (u) => u.id !== t.id && u.city !== t.city && Math.abs(u.ts.getTime() - t.ts.getTime()) <= 2 * 60 * MIN,
      )
      if (other) {
        add(t.id, {
          rule: 'city-jump',
          text: `за два часа операции из городов ${t.city} и ${other.city}`,
          points: 30,
        })
      }
    }
  }

  // Итоговый скор: сумма баллов, но не выше 100.
  const scored: ScoredTx[] = txs.map((t) => {
    const rs = reasons.get(t.id) ?? []
    const score = Math.min(100, rs.reduce((s, r) => s + r.points, 0))
    return { ...t, score, level: levelOf(score), reasons: rs, transit: transit.has(t.id) }
  })

  // Агрегация по счетам: скор = максимум по его операциям.
  const accounts = new Map<string, AccountInfo>()
  const ensure = (id: string): AccountInfo => {
    let a = accounts.get(id)
    if (!a) {
      a = { id, incoming: 0, outgoing: 0, volume: 0, score: 0, level: 'low', reasons: [], neighbors: new Set() }
      accounts.set(id, a)
    }
    return a
  }
  for (const t of scored) {
    const s = ensure(t.sender)
    const r = ensure(t.receiver)
    s.outgoing++
    r.incoming++
    s.volume += t.amount
    r.volume += t.amount
    s.neighbors.add(t.receiver)
    r.neighbors.add(t.sender)
    for (const acc of [s, r]) {
      if (t.score > acc.score) {
        acc.score = t.score
        acc.reasons = t.reasons
      }
    }
  }
  for (const a of accounts.values()) a.level = levelOf(a.score)

  return {
    txs: scored,
    accounts,
    totalAmount: scored.reduce((s, t) => s + t.amount, 0),
  }
}
