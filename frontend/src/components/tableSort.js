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
        if (!values.has(id)) values.set(id,{id,step:steps.indexOf(id),risk:batch.accountRisks?.[id] ?? -1,count:0})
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
    controls.innerHTML = '<button class="favorites" type="button" aria-pressed="false">Избранное</button><input type="search" placeholder="Поиск по таблице" aria-label="Поиск по таблице"><select id="sortField" aria-label="Сортировать"></select><button id="sortDirection" type="button"></button>'
    bar.append(anchor,controls)
  }
  const search = controls.querySelector('input')
  const favorites = controls.querySelector('.favorites')
  const prefix = 'secusafe.marks:' + (accounts ? 'account:' : 'transaction:')
  const entries = Array.from(body.rows, row => {
    const id = row.dataset.id
    const key = prefix + id
    const cells = Array.from(row.cells, cell => cell.textContent.toLowerCase())
    const star = document.createElement('button')
    star.type = 'button'
    star.className = 'star'
    star.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-linejoin="round" d="m12 2 3 6.5 7 1-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-1Z"/></svg>'
    row.cells[0].prepend(star)
    const seen = document.createElement('i')
    seen.className = 'seen'
    seen.title = 'Просмотрено'
    seen.setAttribute('role','img')
    seen.setAttribute('aria-label','Просмотрено')
    row.cells[0].append(seen)
    function refresh() {
      const state = sessionStorage.getItem(key) || ''
      const saved = state.includes('star')
      star.setAttribute('aria-pressed',saved)
      star.title = saved ? 'Убрать из избранного' : 'Добавить в избранное'
      star.setAttribute('aria-label',star.title + ' · ' + id)
      seen.hidden = !state.includes('seen')
    }
    function update(saved, viewed) {
      const value = (saved ? 'star' : '') + (viewed ? 'seen' : '')
      if (value) sessionStorage.setItem(key,value)
      else sessionStorage.removeItem(key)
      refresh()
    }
    refresh()
    star.onclick = event => {
      event.stopPropagation()
      update(star.getAttribute('aria-pressed') !== 'true', !seen.hidden)
      filterRows()
    }
    row.addEventListener('click', event => {
      if (!event.target.closest('button') && seen.hidden)
        update(star.getAttribute('aria-pressed') === 'true',true)
    },true)
    if (row.classList.contains('selected')) update(star.getAttribute('aria-pressed') === 'true',true)
    return {row,star,cells}
  })
  let message = document.querySelector('#noMatches')
  if (!message) {
    message = document.createElement('p')
    message.id = 'noMatches'
    message.setAttribute('role','status')
    message.textContent = 'Ничего не найдено'
    document.querySelector('#empty').after(message)
  }
  function filterRows() {
    const query = search.value.trim().toLowerCase()
    const onlySaved = favorites.getAttribute('aria-pressed') === 'true'
    const matches = CSS.highlights ? new Highlight() : null
    let count = 0
    let savedCount = 0
    for (const {row,star,cells} of entries) {
      const saved = star.getAttribute('aria-pressed') === 'true'
      if (saved) savedCount++
      row.hidden = (onlySaved && !saved) || !cells.some(text => text.includes(query))
      if (row.hidden) continue
      count++
      if (!query || !matches) continue
      const walker = document.createTreeWalker(row,NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const node = walker.currentNode
        const text = node.data.toLowerCase()
        if (text.length !== node.length) continue
        let start = text.indexOf(query)
        while (start !== -1) {
          const range = new Range()
          range.setStart(node,start)
          range.setEnd(node,start + query.length)
          matches.add(range)
          start = text.indexOf(query,start + query.length)
        }
      }
    }
    if (matches) CSS.highlights.set('search-results',matches)
    favorites.textContent = 'Избранное · ' + savedCount
    message.textContent = onlySaved && !savedCount ? 'Нажмите звезду в строке, чтобы добавить её в избранное' : 'Ничего не найдено'
    message.hidden = (!query && !onlySaved) || count > 0
  }
  favorites.onclick = () => {
    favorites.setAttribute('aria-pressed',favorites.getAttribute('aria-pressed') !== 'true')
    search.oninput()
  }
  search.oninput = () => {
    filterRows()
    body.closest('.grid-scroll').scrollTop = 0
  }
  filterRows()
  const field = controls.querySelector('select')
  const toggle = controls.querySelector('#sortDirection')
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
