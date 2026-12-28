import {createAssistant} from './assistantChat.js'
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
const buttons = [document.querySelector('#toggleLeft'),document.querySelector('#toggleRight')]
const right = document.querySelector('#right')
const assistant = createAssistant(right,buttons[1],()=>{
  if (narrow.matches) setPanel(0,false)
  setPanel(1,true,true)
})
function setPanel(index, open, chat = false) {
  if (index === 1 && open) assistant.show(chat)
  const button = buttons[index]
  const panel = document.getElementById(button.getAttribute('aria-controls'))
  if (index === 0 && !narrow.matches) sessionStorage.setItem('leftOpen',open)
  if (index === 1 && !open) sessionStorage.removeItem('secusafe.chat.open')
  panel.inert = !open
  panel.setAttribute('aria-hidden', !open)
  button.setAttribute('aria-expanded', open)
  button.title = (open ? 'Свернуть' : 'Развернуть') + (index ? ' правую' : ' левую') + ' панель'
  button.setAttribute('aria-label', button.title)
}
const resumeChat = sessionStorage.getItem('secusafe.chat.open') === 'true'
buttons.forEach((button,i) => {
  const leftOpen = !narrow.matches && sessionStorage.getItem('leftOpen') !== 'false'
  setPanel(i,i === 1 ? resumeChat || !!previousView.open : leftOpen,resumeChat)
  button.onclick = () => {
    if (narrow.matches) setPanel(1-i,false)
    setPanel(i,button.getAttribute('aria-expanded') !== 'true',right.classList.contains('chatOpen'))
  }
})
narrow.onchange = () => {
  setPanel(0,!narrow.matches && sessionStorage.getItem('leftOpen') !== 'false')
  if (!right.classList.contains('chatOpen')) setPanel(1,false)
}
document.querySelector('#left nav').insertAdjacentHTML('afterend', `
  <div class="teamLinks">
    <a href="https://github.com/shahmatxyz/Secusafe" target="_blank" rel="noopener" aria-label="GitHub" title="Secusafe на GitHub">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="M12 1a11 11 0 0 0-3.5 21.43c.55.1.75-.24.75-.53v-2.1c-3.06.66-3.7-1.3-3.7-1.3-.5-1.27-1.22-1.6-1.22-1.6-1-.68.08-.67.08-.67 1.1.08 1.68 1.14 1.68 1.14.98 1.68 2.57 1.2 3.2.92.1-.71.38-1.2.7-1.47-2.45-.28-5.02-1.22-5.02-5.44 0-1.2.43-2.19 1.14-2.96-.11-.28-.49-1.4.11-2.92 0 0 .93-.3 3.03 1.13a10.5 10.5 0 0 1 5.51 0c2.1-1.43 3.02-1.13 3.02-1.13.6 1.52.22 2.64.11 2.92.71.77 1.14 1.76 1.14 2.96 0 4.23-2.58 5.16-5.03 5.43.4.34.75 1.01.75 2.04v3.05c0 .3.2.64.76.53A11 11 0 0 0 12 1Z"/></svg>
    </a>
    <a href="https://www.youtube.com/watch?v=m_jNwRqBXcA" target="_blank" rel="noopener" aria-label="Видео на YouTube" title="Смотреть демонстрацию Secusafe">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1.5" y="5" width="21" height="14" rx="4"/><path fill="currentColor" stroke="none" d="M10 8.5v7l6-3.5z"/></svg>
    </a>
    <a href="presentation.pdf" target="_blank" rel="noopener" aria-label="Презентация PDF" title="Открыть презентацию (PDF)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-linejoin="round" d="M6 2h8l5 5v15H6zM14 2v5h5M9 12h7M9 16h7"/></svg>
    </a>
    <button id="contacts" aria-haspopup="dialog" title="Контакты команды" aria-label="Контакты команды">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-linejoin="round" d="M4 3h4l2 5-3 2a16 16 0 0 0 7 7l2-3 5 2v4q0 2-3 1A20 20 0 0 1 3 6q-.5-3 1-3Z"/></svg>
    </button>
  </div>
`)
const team = document.createElement('dialog')
team.className = 'teamDialog'
team.setAttribute('aria-labelledby','teamName')
team.innerHTML = `
  <form method="dialog"><button aria-label="Закрыть">×</button></form>
  <small>Команда</small>
  <h2 id="teamName">Generators</h2>
  <dl>
    <dt>Telegram</dt><dd><a href="https://t.me/seregold" target="_blank" rel="noopener">@seregold</a></dd>
  </dl>
`
document.body.append(team)
document.querySelector('#contacts').onclick = () => team.showModal()
document.onkeydown = event => {
  if (!team.open && narrow.matches && event.key === 'Escape') buttons.forEach((_,i) => setPanel(i,false))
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

export {previousView, narrow, setPanel, restorePanelScroll, reducedMotion}
