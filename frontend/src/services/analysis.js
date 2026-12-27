import {postJson} from './apiClient.js'
import {riskLabels,riskBand} from '../types/analysis.js'

/** @param {import('../types/analysis.js').Batch} batch */
export async function scoreBatch(batch) {
  const analysis = await postJson('/api/risk',batch.records.map(row=>row.slice(0,8)))
  const maxima = Object.create(null)
  for (const row of batch.records) {
    const score = analysis[row[0]].score
    row[8] = score
    for (const id of [row[2], row[3]]) maxima[id] = Math.max(maxima[id] ?? 0, score)
  }
  if (!Number.isInteger(analysis[batch.records[0][0]].ml)) throw Error('Перезапустите сервер Secusafe для расчёта ML.')
  batch.ruleWeight = 90
  batch.reasonVersion = 2
  batch.method = 'hybrid'
  batch.analysis = analysis
  batch.accountRisks = maxima
}

export function prepareExport(download, records) {
  const lines = ['transaction_id,risk_score']
  for (const row of records) {
    const id = /[",\r\n]/.test(row[0]) ? '"' + row[0].replaceAll('"','""') + '"' : row[0]
    lines.push(id + ',' + row[8])
  }
  if (download.href) URL.revokeObjectURL(download.href)
  download.href = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], {type:'text/csv;charset=utf-8'}))
  download.hidden = false
}

// Keep the batch scoped to this tab, including when it contains many explanations.
async function encodeBatch(batch) {
  const json = JSON.stringify(batch)
  if (json.length < 250000 || !window.CompressionStream) return json
  const compressed = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))
  const bytes = new Uint8Array(await new Response(compressed).arrayBuffer())
  const chunks = []
  for (let i=0; i<bytes.length; i+=32768) {
    chunks.push(String.fromCharCode(...bytes.subarray(i,i+32768)))
  }
  return 'gzip:' + btoa(chunks.join(''))
}

async function decodeBatch() {
  const stored = sessionStorage.getItem('secusafe.batch')
  if (!stored?.startsWith('gzip:')) return JSON.parse(stored)
  const bytes = Uint8Array.from(atob(stored.slice(5)),c=>c.charCodeAt(0))
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).json()
}

// Reuse the two original component scores when only their weights changed.
async function readBatch() {
  const original = sessionStorage.getItem('secusafe.batch')
  const batch = await decodeBatch()
  if (!batch?.records.length || batch.ruleWeight === 90) return batch
  if (batch.reasonVersion !== 2) {
    await scoreBatch(batch)
  } else {
    const maxima = Object.create(null)
    for (const row of batch.records) {
      const item = batch.analysis[row[0]]
      row[8] = item.score = Math.round((90 * item.rules + 10 * item.ml) / 100)
      item.level = riskLabels[riskBand(item.score)]
      for (const id of [row[2],row[3]]) maxima[id] = Math.max(maxima[id] ?? 0,item.score)
    }
    batch.accountRisks = maxima
    batch.ruleWeight = 90
  }
  const packed = await encodeBatch(batch)
  if (sessionStorage.getItem('secusafe.batch') === original)
    sessionStorage.setItem('secusafe.batch',packed)
  return batch
}

export {encodeBatch, readBatch}
