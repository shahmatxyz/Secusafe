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
  const [id,time,from,to,amount,,,,score] = record
  document.querySelector('tr.selected')?.classList.remove('selected')
  row.classList.add('selected')
  details.querySelector('span').textContent = id
  const level = riskLabels[riskBand(score)]
  const values = [score ?? '—',level,analysis.rules,analysis.ml,from,to,amount + ' ₸',time]
  details.querySelectorAll('dd').forEach((cell,i)=>cell.textContent = values[i])
  const scoreCell = details.querySelector('.scoreValue')
  scoreCell.dataset.risk = riskBand(score)
  countUp(scoreCell,values[0],650)
  details.querySelector('.breakdown').open = false
  renderReasons(details.querySelector('.reasons'),record,analysis)
  details.querySelector('a').href = 'graph.html?transaction=' + encodeURIComponent(id)
  details.querySelector('.related').href = 'transactions.html?related=' + encodeURIComponent(id)
  details.hidden = false
  if (restoring) return
  if (narrow.matches) setPanel(0,false)
  setPanel(1,true)
  details.scrollTop = 0
  details.focus({preventScroll:true})
}

function transactionRow(record, batch, primary) {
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
      row.cells[col].replaceChildren(mark)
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
  row.onclick = () => showDetails(row,record,batch.analysis?.[record[0]])
  row.onkeydown = e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      row.click()
    }
  }
  return row
}

function showAccountRow(row, records, restoring = false) {
  const id = row.dataset.id
  const card = document.querySelector('#accountInfo')
  document.querySelector('tr.selected')?.classList.remove('selected')
  row.classList.add('selected')
  fillAccountCard(card,id,records.filter(r=>r[2]===id || r[3]===id),currentBatch)
  card.querySelector('.accountGraph').href = 'graph.html?account=' + encodeURIComponent(id)
  card.hidden = false
  if (restoring) return
  if (narrow.matches) setPanel(0,false)
  setPanel(1,true)
  card.scrollTop = 0
  card.focus({preventScroll:true})
}

function accountRow(id, score, records) {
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
  if (id === previousView.row) row.classList.add('selected')
  row.onclick = e => { if (!e.target.closest('a')) showAccountRow(row,records) }
  row.onkeydown = e => {
    if (e.target === row && ['Enter',' '].includes(e.key)) {
      e.preventDefault()
      showAccountRow(row,records)
    }
  }
  return row
}

window.addEventListener('pageshow', async () => {
  const batch = JSON.parse(sessionStorage.getItem('secusafe.batch'))
  currentBatch = batch
  const records = batch?.records ?? []
  if (records.length && batch.reasonVersion !== 2) {
    const status = document.querySelector('#empty')
    status.hidden = false
    status.textContent = 'Пересчитываем риск с Isolation Forest…'
    try {
      await scoreBatch(batch)
      sessionStorage.setItem('secusafe.batch', JSON.stringify(batch))
    } catch (error) {
      status.textContent = 'Не удалось обновить оценки. ' + error.message
      return
    }
  }
  const fragment = document.createDocumentFragment()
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
      document.querySelector('main h2').textContent = 'Операции цепочки'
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
      const row = transactionRow(primary,batch,primary)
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
        fragment.append(transactionRow(record,batch,primary))
    }
  } else {
    const accounts = new Set(records.flatMap(r=>[r[2],r[3]]))
    for (const id of [...accounts].sort()) fragment.append(accountRow(id,batch.accountRisks?.[id],records))
  }
  document.querySelector('#empty').hidden = !!fragment.childElementCount
  document.querySelector('tbody').replaceChildren(fragment)
  configureSort(records, batch)
  const viewport = document.querySelector('.grid-scroll')
  const selected = document.querySelector('tr.selected')
  if (selected && template && !filterAccount) {
    showAccountRow(selected,records,true)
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

function configureSort(records, batch) {
  const accounts = !!template && !filterAccount
  const body = document.querySelector('tbody')
  const rows = [...body.rows].filter(row=>!row.classList.contains('primary'))
  const fields = accounts
    ? {id:['По номеру счёта',0],risk:['По макс. риску',1],count:['По числу операций',2]}
    : {risk:['По риску',8],id:['По номеру операции',0],amount:['По сумме',4],date:['По дате',1]}
  if (steps.length) fields.step = ['По порядку цепочки',null]
  const values = new Map()
  for (const r of records) {
    if (accounts) {
      for (const id of new Set([r[2],r[3]])) {
        if (!values.has(id)) values.set(id,{id,risk:batch.accountRisks?.[id] ?? -1,count:0})
        values.get(id).count++
      }
    } else {
      values.set(r[0],{id:r[0],risk:r[8] ?? -1,amount:Number(r[4]),date:Date.parse(r[1]),step:steps.indexOf(r[0])})
    }
  }
  let controls = document.querySelector('.sortControls')
  if (!controls) {
    const anchor = document.querySelector(accounts ? 'main h2' : '.riskLegend')
    const bar = document.createElement('div')
    bar.className = 'sortBar'
    anchor.before(bar)
    controls = document.createElement('div')
    controls.className = 'sortControls'
    controls.innerHTML = '<select id="sortField" aria-label="Сортировать"></select><button id="sortDirection" type="button"></button>'
    bar.append(anchor,controls)
  }
  const field = controls.querySelector('select')
  const toggle = controls.querySelector('button')
  const defaultOrder = key => ['id','step'].includes(key) ? 'ascending' : 'descending'
  const initial = field.value || previousView.sort || (steps.length ? 'step' : accounts ? 'id' : 'risk')
  field.replaceChildren(...Object.entries(fields).map(([key,[label]])=>new Option(label,key)))
  field.value = initial
  toggle.dataset.order ||= previousView.direction || defaultOrder(field.value)
  const headers = [...document.querySelectorAll('thead th')]
  const collator = new Intl.Collator('ru',{numeric:true})
  function apply(reset) {
    const key = field.value
    const asc = toggle.dataset.order === 'ascending'
    const arrow = asc ? '↑' : '↓'
    toggle.textContent = arrow
    toggle.title = asc ? 'По возрастанию. Сменить на убывание' : 'По убыванию. Сменить на возрастание'
    toggle.setAttribute('aria-label',toggle.title)
    headers.forEach((th,i)=>{
      th.removeAttribute('aria-sort')
      th.textContent = th.textContent.replace(/ [↑↓]$/,'')
      if (i === fields[key][1]) {
        th.setAttribute('aria-sort',toggle.dataset.order)
        th.textContent += ' '+arrow
      }
    })
    rows.sort((a,b)=>{
      const x = values.get(a.dataset.id), y = values.get(b.dataset.id)
      const diff = key==='id' ? collator.compare(x.id,y.id) : x[key]-y[key]
      return (asc ? diff : -diff) || collator.compare(x.id,y.id)
    })
    const fragment = document.createDocumentFragment()
    for (const row of rows) fragment.append(row)
    body.append(fragment)
    if (reset) body.closest('.grid-scroll').scrollTo({top:0,behavior:'instant'})
  }
  field.onchange = ()=>{toggle.dataset.order=defaultOrder(field.value);apply(true)}
  toggle.onclick = ()=>{toggle.dataset.order=toggle.dataset.order==='ascending'?'descending':'ascending';apply(true)}
  apply(false)
}
