const schema = [
  ['transaction_id','Номер операции','T000123'],
  ['timestamp','Дата и время','2026-11-14 03:12:45'],
  ['sender_account','Счёт отправителя','ACC0042'],
  ['receiver_account','Счёт получателя','ACC0187'],
  ['amount','Сумма в тенге','49900'],
  ['channel','Канал операции','mobile / atm / card / web'],
  ['city','Город операции','Актобе'],
  ['sender_account_age_days','Сколько дней существует счёт отправителя','12']
]

function* rows(text, delimiter) {
  let row = [], field = '', quoted = false
  for (let i = 0; i <= text.length; i++) {
    const c = text[i] ?? '\n'
    if (c === '"') {
      if (quoted && text[i+1] === '"') {
        field += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && (c === delimiter || c === '\n' || c === '\r')) {
      row.push(field.trim())
      field = ''
      if (c !== delimiter) {
        if (row.length > 1 || row[0]) yield row
        row = []
      }
    } else field += c
  }
  if (quoted) throw Error('В CSV не закрыты кавычки.')
}

function cents(value, line) {
  let v = value.replace(/₸|KZT|\s/gi,'')
  if (v.includes(',') && v.includes('.')) {
    v = v.replaceAll(v.lastIndexOf(',') > v.lastIndexOf('.') ? '.' : ',', '')
  }
  const match = /^([+-]?)(\d+)(?:[.,](\d{1,2}))?$/.exec(v)
  if (!match) throw Error('Проверьте сумму в записи № ' + line + '.')
  return BigInt(match[1] + match[2] + (match[3] || '').padEnd(2,'0'))
}

function summarize(text) {
  const header = text.trimStart().split(/[\r\n]/,1)[0].replace(/"[^"]*"/g,'')
  const delimiter = [';',',','\t'].sort((a,b)=>header.split(b).length-header.split(a).length)[0]
  const data = rows(text, delimiter)
  const columns = (data.next().value || []).map(s=>s.toLowerCase())
  const indices = schema.map(([key])=>columns.indexOf(key))
  const risk = columns.findIndex(key=>['risk','risk_score'].includes(key))
  const missing = schema.filter((_,i)=>indices[i] === -1).map(([key])=>key)
  if (missing.length) throw Error('В CSV отсутствуют столбцы: ' + missing.join(', ') + '.')
  if (columns.length !== schema.length + Number(risk >= 0)) {
    throw Error('В CSV есть лишние или повторяющиеся столбцы. Проверьте «Формат таблицы?».')
  }
  const records = []
  const accounts = new Set()
  let total = 0n, count = 0
  for (const row of data) {
    count++
    const fields = indices.map(i=>row[i])
    if (row.length !== columns.length || fields.some(v=>!v)) throw Error('Проверьте столбцы в записи № ' + count + '.')
    accounts.add(fields[2])
    accounts.add(fields[3])
    const minor = cents(fields[4], count)
    if (minor <= 0n) throw Error('Сумма должна быть положительной в записи № ' + count + '.')
    total += minor
    fields[4] = String(minor / 100n) + (minor % 100n ? '.' + String(minor % 100n).padStart(2,'0') : '')
    records.push(fields)
  }
  if (!count) throw Error('В файле нет транзакций.')
  const abs = total < 0n ? -total : total
  const fraction = abs % 100n
  const sum = (total < 0n ? '−' : '') + (abs / 100n).toLocaleString('ru-RU') +
    (fraction ? ',' + String(fraction).padStart(2,'0') : '') + ' ₸'
  return {records, values:[count, accounts.size, sum]}
}

export {schema, summarize}
