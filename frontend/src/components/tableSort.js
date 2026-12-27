import {previousView} from './panels.js'

export function configureSort(records, batch, accounts, steps) {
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
