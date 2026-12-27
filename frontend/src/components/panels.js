const viewKey = () => 'secusafe.view:' + location.pathname + location.search
const previousView = JSON.parse(sessionStorage.getItem(viewKey()) || '{}')
function rightContent() {
  return document.querySelector('#right > section:not([hidden]):not(.tips)') || document.querySelector('.tips')
}
function saveView() {
  const table = document.querySelector('.grid-scroll')
  const plotView = document.querySelector('#plot')?.layout
  const state = {
    open: buttons[1].getAttribute('aria-expanded') === 'true',
    row: document.querySelector('tr.selected')?.dataset.id,
    sort: document.querySelector('#sortField')?.value,
    direction: document.querySelector('#sortDirection')?.dataset.order,
    top: table?.scrollTop, left: table?.scrollLeft,
    panelScroll: rightContent()?.scrollTop,
    mode: document.querySelector('#mode')?.value,
    flagged: document.querySelector('#flagged')?.checked,
    x: plotView?.xaxis?.range, y: plotView?.yaxis?.range
  }
  sessionStorage.setItem(viewKey(), JSON.stringify(state))
  sessionStorage.setItem('secusafe.last:' + location.pathname, location.search)
}
window.addEventListener('pagehide',saveView)
document.querySelectorAll('nav a').forEach(link=>{
  link.addEventListener('click',()=>{
    if (link.pathname !== location.pathname)
      link.search = sessionStorage.getItem('secusafe.last:' + link.pathname) || ''
  })
})
function restorePanelScroll() {
  const content = rightContent()
  if (content) content.scrollTop = previousView.panelScroll || 0
}
window.addEventListener('pageshow',restorePanelScroll)
const narrow = matchMedia('(max-width:760px)')
const buttons = [...document.querySelectorAll('header button')]
function setPanel(index, open) {
  const button = buttons[index]
  const panel = document.getElementById(button.getAttribute('aria-controls'))
  if (index === 0 && !narrow.matches) sessionStorage.setItem('leftOpen',open)
  panel.inert = !open
  panel.setAttribute('aria-hidden', !open)
  button.setAttribute('aria-expanded', open)
  button.title = (open ? 'Свернуть' : 'Развернуть') + (index ? ' правую' : ' левую') + ' панель'
  button.setAttribute('aria-label', button.title)
}
buttons.forEach((button,i) => {
  setPanel(i,i === 1 ? !!previousView.open : !narrow.matches && sessionStorage.getItem('leftOpen') !== 'false')
  button.onclick = () => {
    if (narrow.matches) setPanel(1-i,false)
    setPanel(i,button.getAttribute('aria-expanded') !== 'true')
  }
})
narrow.onchange = () => buttons.forEach((_,i) => setPanel(i,i === 0 && !narrow.matches && sessionStorage.getItem('leftOpen') !== 'false'))
document.onkeydown = event => {
  if (narrow.matches && event.key === 'Escape') buttons.forEach((_,i) => setPanel(i,false))
}
document.querySelectorAll('aside').forEach(panel => {
  const grip = document.createElement('div')
  grip.className = 'grip'
  grip.tabIndex = 0
  grip.setAttribute('role','separator')
  grip.setAttribute('aria-orientation','vertical')
  grip.setAttribute('aria-label',panel.getAttribute('aria-label'))
  grip.setAttribute('aria-controls',panel.id)
  panel.append(grip)

  const direction = panel.id === 'left' ? 1 : -1
  const widths = JSON.parse(sessionStorage.getItem(panel.id+'Widths') || '{}')
  function saveWidth() {
    sessionStorage.setItem(panel.id+'Widths',JSON.stringify(widths))
  }
  function resize() {
    const min = Math.min(160, innerWidth * .65)
    const max = innerWidth * (narrow.matches ? .94 : direction === 1 ? .35 : .45)
    const value = widths[narrow.matches]
    const width = Math.max(min, Math.min(max, value))
    document.documentElement.style.setProperty('--' + panel.id, value == null ? '' : width + 'px')
    grip.setAttribute('aria-valuemin',Math.round(min))
    grip.setAttribute('aria-valuemax',Math.round(max))
    grip.setAttribute('aria-valuenow',panel.offsetWidth)
  }
  let start
  grip.onpointerdown = e => {
    if (e.button !== 0 || !e.isPrimary) return
    grip.setPointerCapture(e.pointerId)
    start = {x:e.clientX, width:panel.offsetWidth}
    document.body.classList.add('dragging')
  }
  grip.onpointermove = e => {
    if (!start || !grip.hasPointerCapture(e.pointerId)) return
    widths[narrow.matches] = start.width + direction * (e.clientX - start.x)
    resize()
  }
  grip.onlostpointercapture = () => {
    saveWidth()
    start = null
    document.body.classList.remove('dragging')
  }
  grip.ondblclick = () => {
    delete widths[narrow.matches]
    saveWidth()
    resize()
  }
  grip.onkeydown = e => {
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return
    e.preventDefault()
    widths[narrow.matches] = panel.offsetWidth + direction * (e.key === 'ArrowLeft' ? -8 : 8)
    saveWidth()
    resize()
  }
  window.addEventListener('resize',resize)
  resize()
})

// Keep native touch, keyboard and horizontal scrolling. Plotly owns its wheel events.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
let scrollInstances = []
function configureScrolling() {
  scrollInstances.forEach(instance=>instance.destroy())
  scrollInstances = []
  if (reducedMotion.matches || !window.Lenis) return
  for (const wrapper of document.querySelectorAll('nav,main,.grid-scroll,#options,#right > #accountInfo,#guide,#details,.tips')) {
    const scroller = new Lenis({
      wrapper, content:wrapper.querySelector('table') || wrapper,
      autoRaf:true, lerp:0.115, __experimental__naiveDimensions:true,
      prevent:el=>el.id==='plot' || el.tagName==='SELECT' || (el!==wrapper && el.classList.contains('grid-scroll')),
      virtualScroll:({event})=>!event.shiftKey && Math.abs(event.deltaY)>=Math.abs(event.deltaX)
    })
    scrollInstances.push(scroller)
  }
}
window.addEventListener('DOMContentLoaded',configureScrolling)
reducedMotion.addEventListener('change',configureScrolling)

requestAnimationFrame(()=>requestAnimationFrame(()=>{
  document.documentElement.classList.remove('initializing','leftOpen')
}))

function fillAccountCard(card,id,nearby,batch) {
  const total = column => {
    let cents = 0n
    for (const row of nearby) {
      if (row[column] !== id) continue
      const [whole, fraction = ''] = String(row[4]).split('.')
      cents += BigInt(whole + fraction.padEnd(2,'0'))
    }
    return (cents/100n).toLocaleString('ru-RU') +
      (cents%100n ? ',' + String(cents%100n).padStart(2,'0') : '') + ' ₸'
  }
  card.querySelector('h2').textContent = 'Счёт ' + id
  const values = [nearby.length,total(3),total(2),nearby.reduce((max,r)=>Math.max(max,r[8]),0)+' / 100',nearby.filter(r=>r[8]>=70).length]
  card.querySelectorAll('dd')[3].dataset.risk = riskBand(nearby.reduce((max,r)=>Math.max(max,r[8]),0))
  card.querySelectorAll('dd').forEach((cell,i)=>cell.textContent=values[i])
  const peak = nearby.reduce((a,b)=>a[8]>=b[8]?a:b)
  renderReasons(card.querySelector('.reasons'),peak,batch.analysis?.[peak[0]],nearby)
  card.querySelector('.allOperations').href = 'accounts.html?account=' + encodeURIComponent(id)
}

const counters = new WeakMap()
function countUp(el, value, duration = 1250) {
  cancelAnimationFrame(counters.get(el))
  const label = String(value)
  el.textContent = label
  el.setAttribute('aria-label',label)
  if (reducedMotion.matches || !/^[\d\s,₸]+$/.test(label)) return
  const money = label.includes('₸')
  const decimal = label.includes(',')
  const target = BigInt(label.replace(/\D/g,''))
  const start = performance.now()
  function tick(now) {
    const progress = Math.max(0,(now-start)/duration)
    if (progress >= 1 || reducedMotion.matches) {
      el.textContent = label
      return
    }
    const current = target * BigInt(Math.floor(1000000*(1-(1-progress)**3))) / 1000000n
    const whole = decimal ? current/100n : current
    const fraction = decimal ? ','+String(current%100n).padStart(2,'0') : ''
    el.textContent = money ? whole.toLocaleString('ru-RU')+fraction+' ₸' : String(whole)
    counters.set(el,requestAnimationFrame(tick))
  }
  tick(start)
}

function riskBand(score) {
  return score == null ? 'unknown' : score >= 70 ? 'high' : score >= 40 ? 'medium' : 'low'
}
const riskLabels = {unknown:'—',low:'Низкий',medium:'Средний',high:'Высокий'}

function reasonBlock(container, title, text) {
  const section = document.createElement('details')
  const summary = document.createElement('summary')
  summary.textContent = title
  const description = document.createElement('p')
  description.textContent = text
  section.append(summary, description)
  container.append(section)
  return section
}

function duration(minutes) {
  const n = Math.round(minutes*60)
  if (!n) return '0 с'
  return [Math.floor(n/3600)+' ч',Math.floor(n%3600/60)+' мин',n%60+' с']
    .filter(part=>!part.startsWith('0 ')).join(' ')
}

function reasonContext(reason,row) {
  const [, ,from,to,amount] = row
  const [a,b,c,d,e] = reason.facts
  const money = value=>Number(value).toLocaleString('ru-RU')+' ₸'
  switch(reason.code) {
    case 'f01': return a ? 'Перевод на '+money(amount)+' в '+a.toLocaleString('ru-RU',{maximumFractionDigits:1})+' раза больше суммы сравнения для этого отправителя ('+money(amount/a)+').' : 'Сумма перевода — '+money(amount)+'. Она превышает порог '+money(b)+'.'
    case 'f02': return 'Перевод сделан в '+a+'. Ночное окно — с 00:00 до 04:59.'
    case 'f03': return 'От первой до последней отправки прошло '+duration(b)+'. Всего переводов — '+a+'.'
    case 'f04': return 'На момент перевода возраст счёта '+a+' составлял '+b+' дн.'
    case 'f05': return 'На счёт '+a+' поступило '+money(b)+'. Через '+duration(d)+' после последнего поступления с него отправили '+money(c)+'.'
    case 'f06': return 'За '+duration(b)+' на счёт '+to+' поступили деньги от '+a+' разных отправителей.'
    case 'f07': return 'До порога '+money(a)+' не хватило '+money(a-amount)+'.'+(b>1?' Похожих переводов за сутки — '+b+'.':'')
    case 'f08': return 'На счёте '+a+' совпали канал ('+d+') и секунда минуты ('+e+') у '+b+' из '+c+' операций.'
    case 'f09': return 'На счёт '+to+' поступило по '+money(b)+' от '+a+' разных отправителей.'
    case 'f10': return 'За '+duration(b)+' со счёта '+from+' отправили деньги на '+a+' разных счетов.'
    case 'f11': return 'Через '+a+' прошли '+b+' из '+c+' операций серии.'
    case 'f12': return 'В цепочке '+a+' переводов. От первого до последнего прошло '+duration(b)+'.'
    case 'f13': return 'Сумма снижалась на каждом шаге — с '+money(a)+' до '+money(b)+'.'
    case 'f14': return 'Деньги вернулись на исходный счёт через '+duration(b)+'. Переводов по пути — '+a+'.'
    case 'f15': return 'После поступления '+money(a)+' отправили '+money(c)+' на '+b+' разных счетов.'
    case 'f16': return 'За '+duration(c)+' на счёт '+to+' поступило '+money(b)+' от '+a+' отправителей.'
    case 'f17': return 'За период файла на счёт '+to+' поступило '+money(a)+', а списано '+money(b)+'.'
    case 'f18': return 'В файле найдено '+a+' переводов со счёта '+from+' на '+to+'.'
    case 'f19': return 'Между переводами из разных городов ('+a+' → '+b+') прошло '+duration(c)+'.'
    case 'f20': return 'Города связанных переводов — '+reason.facts.join(', ')+'.'
    case 'f21': return 'Через банкомат прошло '+money(amount)+(a?' в конце цепочки.':' после транзитного перевода.')
    case 'f22': return 'В файле у '+from+' всего '+a+' исходящих операций, включая перевод на '+money(amount)+'.'
    case 'f23': return 'Со счёта '+from+' пришло '+a+' из '+b+' поступлений на '+to+'.'
    case 'f24': return 'В '+b+' по общему счёту прошла ещё одна операция — '+a+'.'
  }
}

function renderReasons(container,row,analysis,accountRows) {
  container.replaceChildren()
  if (accountRows) {
    const ties = accountRows.filter(r=>r[8]===row[8])
    const section = reasonBlock(container,'Почему оценка счёта — '+row[8]+'?',
      'Оценка счёта равна максимальному риск-скору среди связанных операций. Всего операций — '+accountRows.length+'. Максимум — '+row[8]+'. '+(ties.length>1?'Такой балл получили '+ties.length+' операций. ':'')+'Ниже приведены причины для '+row[0]+'.')
    for (const r of ties) {
      const link = document.createElement('a')
      link.textContent = 'Открыть операцию '+r[0]
      link.href = 'transactions.html?selected='+encodeURIComponent(r[0])
      section.append(link)
    }
  }
  for (const reason of analysis?.reasons || []) {
    if (!reason.code) continue
    reasonBlock(container,reason.label,reasonContext(reason,row))
  }
  if (!accountRows && !analysis?.reasons?.length) container.textContent = 'Правила не выявили признаков риска.'
}

// Keep a separate path for each browser history entry.
const trail = document.createElement('div')
trail.id = 'trail'
trail.setAttribute('role','navigation')
trail.setAttribute('aria-label','Путь')
document.querySelector('#toggleRight').before(trail)
let trailWidth = 0
new ResizeObserver(()=>{
  const atEnd = trail.scrollLeft + trailWidth >= trail.scrollWidth - 2
  trailWidth = trail.clientWidth
  if (atEnd) trail.scrollLeft = trail.scrollWidth
}).observe(trail)
const trailKey = 'secusafe.nextTrail'
const pendingTrail = JSON.parse(sessionStorage.getItem(trailKey) || 'null')
sessionStorage.removeItem(trailKey)
const returningToList = pendingTrail?.url === location.href && pendingTrail.back
if (returningToList && !new URLSearchParams(location.search).has('selected')) {
  delete previousView.row
  if (!location.pathname.endsWith('graph.html')) setPanel(1,false)
}

function routeStep() {
  const url = new URL(location.href)
  const p = url.searchParams
  const accountId = p.get('account')
  let label = document.querySelector('#left [aria-current]').textContent.trim()
  if (url.pathname.endsWith('graph.html')) {
    if (accountId || p.has('transaction')) label = (accountId || p.get('transaction'))+' · граф'
  } else {
    url.searchParams.delete('selected')
    if (accountId) label = accountId+' · транзакции'
    if (p.has('related')) label = p.get('related')+' · связанные транзакции'
    if (p.has('step')) label = 'Операции цепочки'
  }
  return {url:url.href,label}
}

function drawTrail(path) {
  history.replaceState({...history.state,trail:path},'')
  trail.replaceChildren()
  path.forEach((item,i)=>{
    const a = document.createElement('a')
    a.href = item.url
    a.textContent = item.label
    a.dataset.index = i
    if (i === path.length-1) a.setAttribute('aria-current','page')
    trail.append(a)
  })
  trail.scrollLeft = trail.scrollWidth
}
function visitStep(path,step) {
  const i = path.findIndex(item=>item.url===step.url)
  drawTrail(i<0 ? [...path,step] : path.slice(0,i+1))
}
function selectStep(id,isAccount=false) {
  const path = (history.state?.trail || []).filter(step=>!step.selection)
  const url = new URL(location.href)
  url.searchParams.set('selected',id)
  drawTrail([...path,{label:id+(isAccount?' · счёт':' · транзакция'),url:url.href,selection:true}])
}
function visitGraph(path) {
  if (!location.search) drawTrail([routeStep()])
  else visitStep(path,routeStep())
}

if (pendingTrail?.url === location.href) {
  if (pendingTrail.back) drawTrail(pendingTrail.path)
  else visitStep(pendingTrail.path,routeStep())
} else drawTrail(history.state?.trail || [routeStep()])

document.addEventListener('click',event=>{
  const link = event.target.closest('a[href]')
  if (!link || link.download || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || link.origin!==location.origin) return
  const path = history.state?.trail || []
  const back = trail.contains(link)
  const next = back ? path.slice(0,Number(link.dataset.index)+1) :
    link.closest('#left,header,.back') ? [] : path
  sessionStorage.setItem(trailKey,JSON.stringify({url:link.href,path:next,back}))
})
window.addEventListener('popstate',()=>drawTrail(history.state?.trail || [routeStep()]))
trail.addEventListener('wheel',e=>{
  if (trail.scrollWidth>trail.clientWidth && Math.abs(e.deltaY)>Math.abs(e.deltaX)) {
    e.preventDefault()
    trail.scrollLeft+=e.deltaY
  }
},{passive:false})

function fillTransactionCard(details,record,analysis = {}) {
  const [id,time,from,to,amount,,,,score] = record
  details.querySelector('span').textContent = id
  const level = riskLabels[riskBand(score)]
  const values = [score ?? '—',level,analysis.rules,analysis.ml,from,to,amount + ' ₸',time]
  details.querySelectorAll('dd').forEach((cell,i)=>cell.textContent = values[i])
  const scoreCell = details.querySelector('.scoreValue')
  scoreCell.dataset.risk = riskBand(score)
  countUp(scoreCell,values[0],650)
  details.querySelector('.breakdown').open = false
  renderReasons(details.querySelector('.reasons'),record,analysis)
  details.querySelector('.related').href = 'transactions.html?related=' + encodeURIComponent(id)
  details.hidden = false
}
