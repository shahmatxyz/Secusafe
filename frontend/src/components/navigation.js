import {previousView, setPanel} from './panels.js'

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

export {selectStep, visitGraph}
