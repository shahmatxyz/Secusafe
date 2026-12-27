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

function fillAccountCard(card,id,nearby) {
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
  card.querySelectorAll('dd').forEach((cell,i)=>cell.textContent=values[i])
  card.querySelector('a').href = 'accounts.html?account=' + encodeURIComponent(id)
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
