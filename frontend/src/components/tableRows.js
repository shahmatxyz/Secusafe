import {riskBand, riskLabels} from '../types/analysis.js'
import {previousView} from './panels.js'

function transactionRow(record, batch, primary, showDetails, filterAccount, chainParams) {
  const row = document.createElement('tr')
  row.dataset.id = record[0]
  if ((chainParams.get('selected') || previousView.row) === record[0]) row.classList.add('selected')
  for (const value of record) row.insertCell().textContent = value ?? '—'
  if (primary) {
    for (const col of [2,3]) {
      const id = record[col]
      if (id !== primary[2] && id !== primary[3]) continue
      const mark = document.createElement('mark')
      mark.textContent = id
      mark.className = id === primary[2] ? 'sourceMatch' : 'destinationMatch'
      mark.title = id === primary[2] ? 'Отправитель основной операции' : 'Получатель основной операции'
      const link = document.createElement('a')
      link.href = 'accounts.html?account=' + encodeURIComponent(id)
      link.setAttribute('aria-label','Открыть операции счёта ' + id)
      link.append(mark)
      row.cells[col].replaceChildren(link)
    }
  }
  const score = record[8]
  const marker = row.insertCell()
  const indicator = document.createElement('i')
  indicator.dataset.risk = riskBand(score)
  indicator.title = score == null ? 'Нет оценки' : riskLabels[riskBand(score)] + ' риск'
  indicator.setAttribute('role','img')
  indicator.setAttribute('aria-label',indicator.title)
  marker.append(indicator)
  if (filterAccount) {
    const self = record[2] === record[3]
    const incoming = record[3] === filterAccount
    const amount = row.cells[4]
    amount.className = self ? 'self' : incoming ? 'incoming' : 'outgoing'
    amount.prepend(self ? 'Себе  ' : incoming ? 'Получено  +' : 'Отправлено  −')
  }
  row.tabIndex = 0
  row.setAttribute('aria-controls','right')
  row.onclick = e => {
    if (!e.target.closest('a')) showDetails(row,record,batch.analysis?.[record[0]])
  }
  row.onkeydown = e => {
    if (e.target === row && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      row.click()
    }
  }
  return row
}

function accountRow(id, score, records, showAccountRow, chainParams) {
  const row = document.createElement('tr')
  row.insertCell().textContent = id
  row.insertCell().textContent = Number.isInteger(score) && score >= 0 && score <= 100 ? score : '—'
  row.cells[1].dataset.risk = riskBand(score)
  const link = document.createElement('a')
  link.href = 'accounts.html?account=' + encodeURIComponent(id)
  link.textContent = 'Открыть'
  row.insertCell().append(link)
  const graph = document.createElement('a')
  graph.href = 'graph.html?account=' + encodeURIComponent(id)
  graph.textContent = 'Открыть граф'
  graph.setAttribute('aria-label','Открыть граф счёта ' + id)
  row.insertCell().append(graph)
  row.dataset.id = id
  row.tabIndex = 0
  row.setAttribute('aria-controls','accountInfo')
  if (id === (chainParams.get("selected") || previousView.row)) row.classList.add('selected')
  row.onclick = e => { if (!e.target.closest('a')) showAccountRow(row,records) }
  row.onkeydown = e => {
    if (e.target === row && ['Enter',' '].includes(e.key)) {
      e.preventDefault()
      showAccountRow(row,records)
    }
  }
  return row
}

export {transactionRow, accountRow}
