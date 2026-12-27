async function scoreBatch(batch) {
  const response = await fetch('/api/risk', {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(batch.records.map(row => row.slice(0,8)))
  })
  if (response.status === 413) throw Error('Слишком большой файл для анализа. Уменьшите объём данных.')
  if (!response.headers.get('content-type')?.includes('application/json')) throw Error('Сервис анализа временно недоступен.')
  const analysis = await response.json()
  if (!response.ok) throw Error(analysis.error || 'Не удалось рассчитать риск.')
  const maxima = Object.create(null)
  for (const row of batch.records) {
    const score = analysis[row[0]].score
    row[8] = score
    for (const id of [row[2], row[3]]) maxima[id] = Math.max(maxima[id] ?? 0, score)
  }
  if (!Number.isInteger(analysis[batch.records[0][0]].ml)) throw Error('Перезапустите сервер Secusafe для расчёта ML.')
  batch.reasonVersion = 2
  batch.method = 'hybrid'
  batch.analysis = analysis
  batch.accountRisks = maxima
}


function prepareExport(download, records) {
  const lines = ['transaction_id,risk_score']
  for (const row of records) {
    const id = /[",\r\n]/.test(row[0]) ? '"' + row[0].replaceAll('"','""') + '"' : row[0]
    lines.push(id + ',' + row[8])
  }
  if (download.href) URL.revokeObjectURL(download.href)
  download.href = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], {type:'text/csv;charset=utf-8'}))
  download.hidden = false
}
