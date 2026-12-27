import {readBatch} from './analysis.js'
import {findChains} from './chains.js'
import {reasonContext} from '../components/reasons.js'

const historyKey = 'secusafe.chat.messages'
const cooldownKey = 'secusafe.chat.retryAt'

export function historyItems() {
  const data = JSON.parse(localStorage.getItem(historyKey) || '[]')
  if (!Array.isArray(data)) return []
  return data.map(item => typeof item === 'string' ? {role:'user',text:item} : item)
    .filter(item => item && typeof item.text === 'string')
}

function save(item) {
  localStorage.setItem(historyKey,JSON.stringify([...historyItems(),item]))
}

export function retrySeconds() {
  return Math.max(0,Math.ceil((Number(localStorage.getItem(cooldownKey)) - Date.now())/1000))
}

function accountSummary(records,analysis) {
  const accounts = new Map()
  for (const row of records) {
    for (const id of new Set(row.slice(2,4))) {
      if (!accounts.has(id)) accounts.set(id,{id,count:0,incoming:0,outgoing:0,risk:-1})
      const account = accounts.get(id)
      account.count++
      const cents = Math.round(Number(row[4])*100)
      if (id === row[2]) account.outgoing += cents
      if (id === row[3]) account.incoming += cents
      if (row[8] > account.risk) {
        const assessment = analysis[row[0]]
        Object.assign(account,{risk:row[8],rules:assessment?.rules,ml:assessment?.ml,
          reasons:assessment?.reasons?.map(reason => reason.label) || []})
      }
    }
  }
  for (const item of accounts.values()) {
    item.incoming /= 100
    item.outgoing /= 100
  }
  return accounts
}

function chainLink(path) {
  const params = new URLSearchParams()
  for (const row of path) params.append('step',row[0])
  return 'graph.html?' + params
}

function evidence(row,analysis) {
  const result = analysis[row[0]]
  return {id:row[0],risk:row[8],rules:result?.rules,ml:result?.ml,
    reasons:(result?.reasons || []).map(reason => ({
      label:reason.label,points:reason.points,detail:reasonContext(reason,row)
    }))}
}

export function pageData(batch,view,question) {
  const {records=[],analysis={}} = batch || {}
  const {page,selected,visible,graph} = view
  const context = {page,selected}
  const links = new Map()
  const actions = []
  const result = {context,links,actions}
  if (page === 'upload') {
    context.summary = batch?.values
    context.columns = ['операций','счетов','сумма в тенге']
    result.local = batch ? 'Загружено операций — '+batch.values[0]+', счетов — '+batch.values[1]+
      '. Для разбора откройте таблицу транзакций.' : 'Выберите CSV или загрузите демоданные.'
    actions.push({label:'Открыть транзакции',href:'transactions.html'})
    return result
  }
  const normalized = question.toLowerCase()
  const mentioned = id => normalized.includes(id.toLowerCase())
  const accountLink = id => links.set(id,'accounts.html?selected='+encodeURIComponent(id))
  const priority = (id,risk) => (selected === id ? 1000 : 0) + (mentioned(id) ? 500 : 0) + risk
  if (page === 'accounts') {
    const all = accountSummary(records,analysis)
    const accounts = [...all.values()].filter(a => visible.has(a.id) || a.id === selected)
    accounts.sort((a,b) => priority(b.id,b.risk)-priority(a.id,a.risk))
    context.accounts = accounts
    context.total = accounts.length
    for (const item of accounts) accountLink(item.id)
    const item = accounts.find(a => mentioned(a.id)) || all.get(selected) || accounts[0]
    if (item) {
      result.local = item.id+' · максимальный риск '+item.risk+'/100. Операций — '+item.count+
        '. Поступило '+item.incoming+' ₸, отправлено '+item.outgoing+' ₸. '+
        (item.reasons.slice(0,3).join('. ') || 'Сработавших правил нет.')
      actions.push({label:'Связи счёта',href:'graph.html?account='+encodeURIComponent(item.id)})
    }
    return result
  }
  const rows = records.filter(row => visible.has(row[0]))
  const ranked = [...rows].sort((a,b)=>b[8]-a[8] || a[0].localeCompare(b[0]))
  const selectedRow = records.find(row=>row[0]===selected)
  const focus = rows.find(row=>mentioned(row[0])) || selectedRow
  const ordered = [...rows].sort((a,b)=>priority(b[0],b[8])-priority(a[0],a[8]))
  if (selectedRow && !visible.has(selected)) ordered.unshift(selectedRow)
  for (const row of ordered) {
    links.set(row[0],'transactions.html?selected='+encodeURIComponent(row[0]))
    accountLink(row[2])
    accountLink(row[3])
  }
  context.total = rows.length
  context.columns = ['id','date','from','to','KZT','channel','city','ageDays','risk','rules','ml','factors']
  context.factors = {}
  context.rows = ordered.map(row => {
    const item = analysis[row[0]]
    const codes = (item?.reasons || []).map(reason => {
      context.factors[reason.code] = reason.label
      return reason.code
    })
    return [...row,item?.rules,item?.ml,codes.join(',')]
  })
  context.evidence = ordered.slice(0,8).map(row=>evidence(row,analysis))
  if (graph) context.graph = {mode:graph.mode,isolated:graph.isolated,highRiskOnly:graph.highRiskOnly,chain:graph.chain}
  const wantsChain = /цепоч|связан|граф|связи|маршрут/i.test(question)
  const length = question.match(/(?:^|\s)(\d+)\s+(?:[а-яё-]+\s+){0,3}(сч[её]т|перевод|операци|транзакци)/i)
  const hops = length ? Number(length[1]) - Number(/^сч/i.test(length[2])) : null
  const explicit = [...links.keys()].filter(mentioned)
  const required = explicit.length ? explicit : selected ? [selected] : []
  const paths = wantsChain || graph ? findChains(records) : []
  const suitable = candidate => required.every(id => candidate.some(row =>
    row[0] === id || row[2] === id || row[3] === id))
  let path
  for (const candidate of paths) {
    const size = hops ?? candidate.length
    if (size < 1 || size > candidate.length) continue
    for (let start=0; start+size<=candidate.length; start++) {
      const segment = candidate.slice(start,start+size)
      if (!suitable(segment)) continue
      if (!required.length && !segment.every(row=>visible.has(row[0]))) continue
      path = segment
      break
    }
    if (path) break
  }
  if (wantsChain && !path) context.path = []
  if (path && (wantsChain || graph)) {
    context.path = path.map(row=>[row[0],row[2],row[3]])
    const href = chainLink(path)
    actions.push({label:'Выделить цепочку на графе',href},
      {label:'Счета цепочки · '+(path.length+1),href:href.replace('graph.html','accounts.html')},
      {label:'Операции цепочки · '+path.length,href:href.replace('graph.html','transactions.html')})
    for (const row of path) {
      accountLink(row[2])
      accountLink(row[3])
      links.set(row[0],'transactions.html?selected='+encodeURIComponent(row[0]))
    }
  }
  if (wantsChain) {
    if (!path) result.local = 'В текущей выборке подходящая цепочка не найдена.'
    if (path) result.local = 'Возможная цепочка\n'+path.map(r=>r[2]+' → '+r[3]+' · '+r[0]+' · '+r[4]+' ₸').join('\n')
    else if (focus) {
      result.local = focus[2]+' → '+focus[3]+'. Подходящей цепочки по времени и суммам не найдено.'
      actions.push({label:'Открыть связи',href:'graph.html?transaction='+encodeURIComponent(focus[0])})
    }
  } else if (/перв|топ|приоритет|проверить|рискован/i.test(question) && ranked.length) {
    const count = Math.min(10,Number(question.match(/\b\d{1,2}\b/)?.[0]) || 5)
    const top = ranked.slice(0,count)
    context.top = top.map(row=>evidence(row,analysis))
    for (const row of top) {
      actions.push({label:row[0]+' · риск '+row[8]+'/100',href:links.get(row[0])})
    }
    result.local = top.map((row,i) => (i+1)+'. '+row[0]+' · '+row[8]+'/100 — '+
      (analysis[row[0]]?.reasons?.slice(0,2).map(r=>r.label).join(', ') || 'оценка модели')).join('\n\n')
  } else if (focus) {
    const item = evidence(focus,analysis)
    result.local = focus[0]+' · '+focus[1]+'\n'+focus[2]+' → '+focus[3]+' · '+focus[4]+' ₸\nРиск '+
      item.risk+'/100 · правила '+item.rules+' · ML '+item.ml+'\n'+item.reasons.slice(0,3).map(r=>r.detail || r.label).join('\n')
    actions.push({label:focus[0]+' · правила '+item.rules+' · ML '+item.ml,href:links.get(focus[0])},
      {label:'Связанные операции',href:'transactions.html?related='+encodeURIComponent(focus[0])},
      {label:'Связи на графе',href:'graph.html?transaction='+encodeURIComponent(focus[0])})
  }
  // Resolve targeted requests against the whole view before sending a smaller evidence set.
  let relevant
  if (context.top) relevant = context.top.map(item=>item.id)
  else if (wantsChain && path) relevant = path.map(row=>row[0])
  else if (focus && /отч[её]т|по этой|по выбранной|по данной/i.test(question)) relevant = [focus[0]]
  if (relevant) {
    context.rows = context.rows.filter(row=>relevant.includes(row[0]))
    context.evidence = context.top ? [] : records.filter(row=>relevant.includes(row[0])).map(row=>evidence(row,analysis))
    context.truncated = context.rows.length < rows.length
  }
  return result
}

function currentView() {
  const graph = document.querySelector('#plot')?.assistantView
  const params = new URLSearchParams(location.search)
  const page = document.querySelector('#drop') ? 'upload' : document.querySelector('#plot') ? 'graph' :
    document.querySelector('#operations') && !params.has('account') ? 'accounts' : 'transactions'
  const selected = document.querySelector('tr.selected')?.dataset.id || (graph ? params.get('transaction') || params.get('account') : null)
  const visible = new Set(graph?.ids || Array.from(document.querySelectorAll('tbody tr:not([hidden])'),row=>row.dataset.id))
  return {page,selected,visible,graph}
}

function limitContext(context) {
  const rows = context.rows || context.accounts
  if (!rows) return
  let size = 0
  const limit = rows.findIndex(row => {
    size += JSON.stringify(row).length + 2
    return size > 155000
  })
  if (limit >= 0) {
    rows.length = limit
    context.truncated = true
  }
}

export async function ask(question,onSaved) {
  const view = currentView()
  const batch = await readBatch()
  const scope = (batch?.chatId || batch?.name || 'empty') + ':' + view.page
  const history = historyItems().filter(item=>item.scope===scope).slice(-6)
    .map(({role,text})=>({role,text:text.slice(0,1800)}))
  const {context,links,actions,local} = pageData(batch,view,question)
  limitContext(context)
  save({role:'user',text:question,scope})
  onSaved()
  let data
  try {
    const response = await fetch('/api/chat',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({question,history,context}),signal:AbortSignal.timeout(45000)
    })
    data = await response.json()
  } catch {
    data = {error:'busy',retryAfter:15}
  }
  if (data.retryAfter) localStorage.setItem(cooldownKey,Date.now()+data.retryAfter*1000)
  const fallback = /как читать риск|что такое риск/i.test(question)
    ? 'Риск 0–39 — низкий, 40–69 — средний, 70–100 — высокий. Правила дают 90% оценки, ML — 10%.'
    : local
  const text = data.answer || fallback || 'Откройте нужную запись или запросите пять операций для проверки.'
  const source = data.answer ? 'Секки' : data.error === 'missing_key' ? 'Локальный разбор · Gemini не подключён' :
    'Локальный разбор · Gemini недоступен'
  const references = [...links].filter(([id])=>text.includes(id))
  save({role:'assistant',scope,text,source,actions,references})
}
