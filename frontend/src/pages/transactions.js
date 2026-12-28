import {selectStep} from '../components/navigation.js'
import {previousView,narrow,setPanel,restorePanelScroll} from '../components/panels.js'
import {fillTransactionCard,fillAccountCard} from '../components/details.js'
import {transactionRow,accountRow} from '../components/tableRows.js'
import {configureSort} from '../components/tableSort.js'
import {readBatch,prepareExport} from '../services/analysis.js'

let currentBatch
const chainParams = new URLSearchParams(location.search)
const steps = chainParams.getAll('step')
const relatedId = new URLSearchParams(location.search).get('related')
const filterAccount = new URLSearchParams(location.search).get('account')
const template = document.querySelector('#operations')
if (template && filterAccount) document.querySelector('.tips p').textContent = 'Нажмите на операцию для просмотра риска и связей. Кнопка «Все счета» вернёт список счетов.'
if (template && filterAccount) document.querySelector('main').replaceWith(template.content.cloneNode(true))
const details = document.querySelector('#details')

function showDetails(row, record, analysis = {}, restoring = false) {
  const id = record[0]
  document.querySelector('tr.selected')?.classList.remove('selected')
  row.classList.add('selected')
  selectStep(id)
  fillTransactionCard(details,record,analysis)
  details.querySelector('a').href = 'graph.html?transaction=' + encodeURIComponent(id)
  if (restoring) return
  if (narrow.matches) setPanel(0,false)
  setPanel(1,true)
  details.scrollTop = 0
  details.focus({preventScroll:true})
}

function showAccountRow(row, records, restoring = false) {
  const id = row.dataset.id
  const card = document.querySelector('#accountInfo')
  document.querySelector('tr.selected')?.classList.remove('selected')
  row.classList.add('selected')
  selectStep(id,true)
  fillAccountCard(card,id,records.filter(r=>r[2]===id || r[3]===id),currentBatch)
  card.querySelector('.accountGraph').href = 'graph.html?account=' + encodeURIComponent(id)
  card.hidden = false
  if (restoring) return
  if (narrow.matches) setPanel(0,false)
  setPanel(1,true)
  card.scrollTop = 0
  card.focus({preventScroll:true})
}

window.addEventListener('pageshow', async () => {
  let batch
  try { batch = await readBatch() }
  catch {
    document.querySelector('#empty').textContent = 'Не удалось прочитать данные. Загрузите CSV повторно.'
    return
  }
  currentBatch = batch
  const records = batch?.records ?? []
  const fragment = document.createDocumentFragment()
  let sortSteps = steps
  if (!template || filterAccount) {
    if (filterAccount) {
      document.querySelector('main h2').textContent = 'Операции счёта ' + filterAccount
      document.querySelector('#empty').textContent = 'Нет связанных операций'
    }
    const download = document.querySelector('#export')
    if (relatedId) {
      document.querySelector('main h2').textContent = 'Связанные транзакции · ' + relatedId
      const back = document.createElement('a')
      back.className = 'back'
      back.href = 'transactions.html'
      back.textContent = '← Все транзакции'
      if (!document.querySelector('.back')) document.querySelector('.heading').before(back)
      document.querySelector('#empty').textContent = 'Операция не найдена'
    }
    if (steps.length) {
      document.querySelector('main h2').textContent = chainParams.get('order') === 'priority' ? 'Приоритет проверки' : 'Операции цепочки'
      const riskHeader = document.querySelector('th[aria-sort]')
      if (riskHeader) {
        riskHeader.removeAttribute('aria-sort')
        riskHeader.textContent = 'Риск'
      }
      document.querySelector('#empty').textContent = 'Операции не найдены'
    }
    if (!steps.length && download && records.length && !filterAccount && !relatedId) {
      prepareExport(download, records)
    }
    const primary = records.find(r=>r[0] === relatedId)
    const participants = new Set(primary?.slice(2,4))
    if (primary) {
      const row = transactionRow(primary,batch,primary,showDetails,filterAccount,chainParams)
      row.classList.add('primary')
      const badge = document.createElement('span')
      badge.textContent = 'Основная'
      row.cells[0].append(badge)
      fragment.append(row)
      document.querySelector('th[aria-sort]')?.removeAttribute('aria-sort')
    }
    if (steps.length) records.sort((a,b)=>steps.indexOf(a[0])-steps.indexOf(b[0]))

    for (const record of records) {
      if (steps.length && !steps.includes(record[0])) continue
      if (relatedId && (record === primary || !(participants.has(record[2]) || participants.has(record[3])))) continue
      if (!filterAccount || record[2] === filterAccount || record[3] === filterAccount)
        fragment.append(transactionRow(record,batch,primary,showDetails,filterAccount,chainParams))
    }
  } else {
    const accounts = new Set(records.flatMap(r=>[r[2],r[3]]))
    if (steps.length) {
      const byId = new Map(records.map(row=>[row[0],row]))
      sortSteps = [...new Set(steps.flatMap(id=>byId.get(id)?.slice(2,4) || []))]
      document.querySelector('main h2').textContent = 'Счета цепочки'
    }
    for (const id of steps.length ? sortSteps : [...accounts].sort()) fragment.append(accountRow(id,batch.accountRisks?.[id],records,showAccountRow,chainParams))
  }
  document.querySelector('#empty').hidden = !!fragment.childElementCount
  document.querySelector('tbody').replaceChildren(fragment)
  configureSort(records, batch, !!template && !filterAccount, sortSteps)
  const viewport = document.querySelector('.grid-scroll')
  const selected = document.querySelector('tr.selected')
  if (selected && template && !filterAccount) {
    showAccountRow(selected,records,!chainParams.has('selected'))
    restorePanelScroll()
  } else if (selected) {
    const record = records.find(r=>r[0]===selected.dataset.id)
    showDetails(selected,record,batch.analysis?.[record[0]],!chainParams.has('selected'))
    restorePanelScroll()
  }
  if (selected && chainParams.has('selected') && previousView.top == null) {
    selected.scrollIntoView({block:'center',behavior:'instant'})
    return
  }
  viewport.scrollTo({top:previousView.top || 0,left:previousView.left || 0,behavior:'instant'})
})
