import {ask,historyItems,retrySeconds} from '../services/assistant.js'

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

// Paint one high-resolution coat for both the chat portrait and the small buttons.
function drawFur() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 320
  const ctx = canvas.getContext('2d')
  const body = new Path2D('M 60 50 Q 160 30 260 50 Q 309 59 280 118 Q 240 205 187 261 Q 160 292 133 261 Q 80 205 40 118 Q 11 59 60 50 Z')
  const light = ctx.createRadialGradient(125,65,10,155,85,208)
  light.addColorStop(0,'#c3ffe5')
  light.addColorStop(.56,'#6ee2bf')
  light.addColorStop(1,'#248f93')
  ctx.fillStyle = light
  ctx.fill(body)
  const coat = ctx.getImageData(0,0,320,320).data
  ctx.lineCap = 'round'
  for (let y=278; y>=38; y-=2) {
    for (let x=30; x<292; x+=2) {
      const pixel = (y*320+x)*4
      if (!coat[pixel+3]) continue
      const angle = Math.atan2(y-115,x-160) + (Math.random()-.5)*1.3
      const length = 8 + Math.random()*19
      const shade = Math.random()*48-24
      const [red,green,blue] = coat.subarray(pixel,pixel+3)
      ctx.strokeStyle = `rgba(${red+shade},${green+shade},${blue+shade},.62)`
      ctx.lineWidth = .8 + Math.random()*2
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.quadraticCurveTo(x+Math.cos(angle)*10,y+Math.sin(angle)*10,
        x+Math.cos(angle+.28)*length,y+Math.sin(angle+.28)*length)
      ctx.stroke()
    }
  }
  return canvas.toDataURL()
}

export function createAssistant(panel,toggle,openChat) {
  const historyKey = 'secusafe.chat.messages'
  const draftKey = 'secusafe.chat.draft'
  const mascot = '<span class="secki" aria-hidden="true"></span>'
  document.documentElement.style.setProperty('--secki-fur', 'url(' + drawFur() + ')')
  toggle.insertAdjacentHTML('beforebegin', `<button id="openChat" title="AI-ассистент" aria-label="Открыть AI-ассистента" aria-controls="right">${mascot}</button>`)
  panel.insertAdjacentHTML('afterbegin', `
    <div class="panelModes" role="group" aria-label="Содержимое правой панели">
      <button aria-pressed="true">Данные</button>
      <button aria-pressed="false" aria-controls="assistantChat">${mascot}<span>AI-ассистент</span></button>
    </div>
    <div id="assistantChat" hidden>
      <div class="chatScroll">
        <div class="chatWelcome">
          <div class="botScene">${mascot}</div>
          <h2>Привет, я Секки!</h2>
          <p>AI-ассистент Secusafe</p>
          <div class="chatPrompts">
            <button>Как читать риск-скор?</button>
            <button>Покажи 5 операций для проверки</button>
            <button>Найди связанные счета и цепочку</button>
          </div>
        </div>
        <div class="chatLog" role="log" aria-label="История сообщений"></div>
      </div>
      <div class="chatProgress" role="status" hidden></div>
      <form class="chatComposer">
        <textarea rows="1" maxlength="4000" aria-label="Сообщение" placeholder="Напишите Секки…"></textarea>
        <button aria-label="Отправить сообщение" title="Отправить сообщение" disabled>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V4m-7 7 7-7 7 7" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
      </form>
      <p class="chatNote" role="status">ИИ может ошибаться. Вопрос и данные из файла могут передаваться в Gemini.</p>
    </div>`)
  const [dataTab,chatTab] = panel.querySelectorAll('.panelModes button')
  const chat = panel.querySelector('#assistantChat')
  const log = chat.querySelector('.chatLog')
  const scroll = chat.querySelector('.chatScroll')
  const form = chat.querySelector('form')
  const input = form.querySelector('textarea')
  const send = form.querySelector('button')
  const note = chat.querySelector('.chatNote')
  const defaultNote = note.textContent

  const progress = chat.querySelector('.chatProgress')
  let pending = false
  let timer
  function updateStatus() {
    clearTimeout(timer)
    const seconds = retrySeconds()
    progress.hidden = !pending && !seconds
    progress.textContent = pending ? 'Секки анализирует данные…' :
      seconds ? 'Секки перегружен. Повторите запрос через ' + seconds + ' с.' : ''
    send.disabled = pending || seconds > 0 || !input.value.trim()
    if (seconds) timer = setTimeout(updateStatus,1000)
  }
  function appendLink(parent,label,href) {
    if (!/^(transactions|accounts|graph)\.html(\?|$)/.test(href)) {
      parent.append(label)
      return
    }
    const link = document.createElement('a')
    link.href = href
    link.textContent = label
    parent.append(link)
  }
  function bubbleFor(item) {
    const bubble = document.createElement('div')
    if (item.role !== 'assistant') {
      bubble.className = 'chatQuestion'
      bubble.textContent = item.text
      return bubble
    }
    bubble.className = 'chatAnswer'
    const source = document.createElement('small')
    source.textContent = item.source
    const draft = document.createElement('span')
    draft.className = 'chatDraftLabel'
    draft.textContent = 'ИИ-черновик'
    draft.title = 'Проверьте ответ по данным'
    source.append(draft)
    bubble.append(source)
    const refs = new Map(item.references)
    const ids = [...refs.keys()].filter(Boolean).sort((a,b)=>b.length-a.length)
    if (ids.length) {
      const escaped = ids.map(id=>id.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))
      const pattern = new RegExp('(?<![\\p{L}\\d_])('+escaped.join('|')+')(?![\\p{L}\\d_])','gu')
      item.text.split(pattern).forEach((part,i)=>{
        if (i%2) appendLink(bubble,part,refs.get(part))
        else bubble.append(part)
      })
    } else bubble.append(item.text)
    const actions = [...(item.actions || [])]
    const graph = actions.find(action=>action.href.startsWith('graph.html?step='))
    if (graph && !actions.some(action=>action.href.startsWith('accounts.html?step='))) {
      actions.push({label:'Счета цепочки',href:graph.href.replace('graph.html','accounts.html')},
        {label:'Операции цепочки',href:graph.href.replace('graph.html','transactions.html')})
    }
    for (const action of actions) {
      const line = document.createElement('div')
      appendLink(line,action.label+' ↗',action.href)
      bubble.append(line)
    }
    return bubble
  }
  function reveal(bubble) {
    if (!bubble || reducedMotion.matches || chat.hidden) return
    bubble.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],
      {duration:210,easing:'ease-out'})
    if (!bubble.classList.contains('chatAnswer')) return
    const walker = document.createTreeWalker(bubble,NodeFilter.SHOW_TEXT)
    const chunks = []
    let length = 0
    while (walker.nextNode()) {
      const node = walker.currentNode
      if (node.parentElement.closest('small')) continue
      const chars = Array.from(node.data)
      chunks.push({node,chars,start:length})
      length += chars.length
      node.data = ''
    }
    const start = performance.now()
    const duration = Math.min(6500,length*13)
    function type(now) {
      if (!bubble.isConnected) return
      const follow = scroll.scrollHeight-scroll.clientHeight-scroll.scrollTop < 40
      const end = chat.hidden || reducedMotion.matches ? length :
        Math.min(length,Math.ceil(length*(now-start)/duration))
      for (const chunk of chunks) {
        if (chunk.start >= end) break
        const value = chunk.chars.slice(0,end-chunk.start).join('')
        if (value !== chunk.node.data) chunk.node.data = value
      }
      if (follow) scroll.scrollTop = scroll.scrollHeight
      if (end < length) requestAnimationFrame(type)
    }
    requestAnimationFrame(type)
  }
  function render(animate = false) {
    const items = historyItems()
    chat.classList.toggle('hasMessages',items.length > 0)
    log.replaceChildren(...items.map(bubbleFor))
    if (animate) reveal(log.lastElementChild)
    scroll.scrollTop = scroll.scrollHeight
    updateStatus()
  }
  function resizeInput() {
    input.style.height = 'auto'
    input.style.height = input.scrollHeight + 'px'
    updateStatus()
  }
  function show(active) {
    sessionStorage.setItem('secusafe.chat.open',active)
    panel.classList.toggle('chatOpen',active)
    dataTab.setAttribute('aria-pressed',!active)
    chatTab.setAttribute('aria-pressed',active)
    chat.hidden = !active
    if (active) {
      resizeInput()
      render()
    }
  }
  dataTab.onclick = () => show(false)
  chatTab.onclick = () => show(true)
  document.querySelector('#openChat').onclick = () => {
    openChat()
    chatTab.focus({preventScroll:true})
  }
  input.value = sessionStorage.getItem(draftKey) || ''
  input.oninput = () => {
    resizeInput()
    sessionStorage.setItem(draftKey,input.value)
  }
  for (const prompt of chat.querySelectorAll('.chatPrompts button')) {
    prompt.onclick = () => {
      input.value = prompt.textContent
      input.oninput()
      input.focus()
    }
  }
  input.onkeydown = event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault()
      form.requestSubmit()
    }
  }
  form.onsubmit = async event => {
    event.preventDefault()
    const text = input.value.trim()
    if (!text || pending || retrySeconds()) return
    pending = true
    note.textContent = defaultNote
    input.value = ''
    input.oninput()
    input.focus()
    try {
      await ask(text,()=>render(true))
    } catch {
      note.textContent = 'Не удалось обработать сообщение. Проверьте данные и хранилище браузера.'
      if (!input.value) input.value = text
      input.oninput()
    } finally {
      pending = false
      render(true)
    }
  }
  window.addEventListener('storage',event => {
    if (!chat.hidden && (event.key === historyKey || event.key === null)) render()
  })
  window.addEventListener('pageshow',() => {
    if (!chat.hidden) render()
  })
  return {show}
}
