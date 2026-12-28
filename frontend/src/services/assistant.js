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
        Object.assign(account,{operation:row[0],risk:row[8],rules:assessment?.rules,ml:assessment?.ml,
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
  const {page,selected,graph} = view
  const context = {page,selected}
  const links = new Map()
  const actions = []
  const result = {context,links,actions}
  context.summary = batch?.values
  if (!records.length) {
    result.local = 'Выберите CSV или загрузите демоданные.'
    return result
  }
  const normalized = question.toLowerCase()
  const tokens = new Set(normalized.match(/[\p{L}\d_-]+/gu) || [])
  const mentioned = id => tokens.has(id.toLowerCase())
  const accountLink = id => links.set(id,'accounts.html?selected='+encodeURIComponent(id))
  const priority = (id,risk) => (selected === id ? 500 : 0) + (mentioned(id) ? 1000 : 0) + risk
  const accounts = [...accountSummary(records,analysis).values()]
  accounts.sort((a,b) => priority(b.id,b.risk)-priority(a.id,a.risk))
  context.accounts = accounts
  context.accountCount = accounts.length
  const rows = records
  const ranked = [...rows].sort((a,b)=>b[8]-a[8] || a[0].localeCompare(b[0]))
  const focus = rows.find(row=>mentioned(row[0])) || records.find(row=>row[0]===selected)
  const score = r => Math.max(priority(r[0],r[8]),priority(r[2],r[8]),priority(r[3],r[8])) +
    (r===focus ? 2000 : 0)
  const ordered = rows.map(row=>({row,rank:score(row)})).sort((a,b)=>b.rank-a.rank).map(entry=>entry.row)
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
  const wantsChain = /цепоч|маршрут|связанн.*счет|связанн.*счёт/i.test(question)
  const length = question.match(/(?:^|\s)(\d+)\s+(?:[а-яё-]+\s+){0,3}(сч[её]т|перевод|операци|транзакци)/i)
  const hops = length ? Number(length[1]) - Number(/^сч/i.test(length[2])) : null
  const explicit = [...links.keys()].filter(mentioned)
  const required = explicit.length ? explicit : selected ? [selected] : []
  const paths = wantsChain ? findChains(records) : []
  if (graph?.chain) paths.sort((a,b)=>Number(b.every((r,i)=>graph.chain[i]===r[0]))-
    Number(a.every((r,i)=>graph.chain[i]===r[0])))
  const suitable = candidate => required.every(id => candidate.some(row =>
    row[0] === id || row[2] === id || row[3] === id))
  let path
  for (const candidate of paths) {
    const size = hops ?? candidate.length
    if (size < 1 || size > candidate.length) continue
    for (let start=0; start+size<=candidate.length; start++) {
      const segment = candidate.slice(start,start+size)
      if (!suitable(segment)) continue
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
  } else if (/перв|топ|приоритет|самы[ехй].*риск|\d+ (операци|перевод|транзакци)/i.test(question) && ranked.length) {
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
      item.risk+'/100 · правила '+item.rules+' · ML '+item.ml+'\n'+item.reasons.slice(0,2).map(r=>r.label).join(', ')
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
  const account = params.get('account')
  return {page,selected:selected || account || params.get('related'),account,graph,steps:params.getAll('step')}
}

function limitContext(context) {
  for (const [rows,budget] of [[context.rows,125000],[context.accounts,45000]]) {
    if (!rows) return
    let size = 0
    const limit = rows.findIndex(row => {
      size += JSON.stringify(row).length + 2
      return size > budget
    })
    if (limit >= 0) {
      rows.splice(limit)
      context.truncated = true
    }
  }
}

// Resolve facts and navigation against the loaded file, never against model-generated URLs.
export function resolveRequest(batch,view,question) {
  const records = batch?.records || []
  const q = question.toLowerCase().replaceAll('ё','е')
  const command = /открой|перейди|покажи|выдели|подсвети|отобрази|переключи/.test(q) &&
    !/не (откр|пере|показ|выдел|подсвет)|только ссыл|как (откр|выдел|пере)/.test(q)
  const ids = q.match(/[\p{L}\d_-]+/gu) || []
  const names = new Map()
  for (const row of records) {
    for (const id of [row[0],row[2],row[3]]) names.set(id.toLowerCase(),id)
  }
  const unknown = ids.find(id=>/^(acc|t)\d+$/.test(id) && !names.has(id))
  if (unknown) return {answer:'В файле нет такой записи.',links:new Map(),actions:[]}
  const explicit = ids.map(id=>names.get(id)).find(Boolean)
  let target = explicit || (/счет/.test(q) && view.account) || view.selected || view.lastTarget
  let positioned = false
  const position = q.match(/середин|средн(?:ий|юю|его)|перв(?:ый|ую|ого)|последн|втор|трет/)
  if (!explicit && position && /счет|операци|транзакци|перевод/.test(q) && !/провер|рискованн/.test(q)) {
    const steps = view.steps?.length ? view.steps : view.lastSteps || view.graph?.chain
    if (steps?.length) {
      const byId = new Map(records.map(r=>[r[0],r]))
      const path = steps.map(id=>byId.get(id))
      if (path.every((r,i)=>r && (!i || path[i-1][3]===r[2]))) {
        const items = /счет/.test(q) ? [path[0][2],...path.map(r=>r[3])] : steps
        const word = position[0]
        const index = word.startsWith('перв') ? 0 : word.startsWith('послед') ? items.length-1 :
          word.startsWith('втор') ? 1 : word.startsWith('трет') ? 2 : (items.length-1)/2
        if (!items[index]) return {answer:'Уточните номер позиции в цепочке.',links:new Map(),actions:[]}
        target = items[index]
        positioned = true
      }
    }
  }
  const row = records.find(r=>r[0]===target)
  const chain = !positioned && /цепоч|маршрут/.test(q)
  const result = pageData(batch,{...view,selected:target},positioned ? target : question)
  const {context,links,actions,local} = result
  const open = (href,answer) => ({...result,answer,href:command ? href : null,actions:[]})
  if (!records.length) return open(null,local)
  const account = context.accounts?.find(a=>a.id===target)
  if (command && account && /операци|транзакци|перевод/.test(q) && !chain)
    return open('accounts.html?account='+encodeURIComponent(target),'Операции счёта '+target)
  if (chain || context.path) {
    if (!context.path?.length) return open(null,'Подходящая цепочка в текущих данных не найдена.')
    const index = /счета цепоч|список счет/.test(q) ? 1 : /операции цепоч|переводы цепоч|таблиц/.test(q) ? 2 : 0
    return {...result,answer:local,href:command ? actions[index].href : null}
  }
  if (command && /граф|связи|связанн.*операци|связанн.*транзакци/.test(q)) {
    const related = row && /связанн.*(операци|транзакци)/.test(q)
    const href = related ? 'transactions.html?related='+encodeURIComponent(target) :
      'graph.html'+(target ? '?'+(row?'transaction':'account')+'='+encodeURIComponent(target) : '')
    return open(href,related ? 'Связанные операции · '+target : 'Граф связей '+(target || ''))
  }
  if (context.top) {
    const params = new URLSearchParams({order:'priority'})
    for (const item of context.top) params.append('step',item.id)
    return open('transactions.html?'+params,local)
  }
  if (/возраст|сколько (дней|лет)|дней счет|как давно/.test(q)) {
    const selected = records.find(r=>r[0]===view.selected)
    const outgoing = account && records.filter(r=>r[2]===target).sort((a,b)=>b[1].localeCompare(a[1]))
    const operation = row || (selected && selected[2]===target ? selected : outgoing?.[0])
    if (!operation ||
        (!row && target !== operation[2]) || /получател/.test(q) && operation[2]!==operation[3] ||
        !/^\d+$/.test(operation[7] ?? '')) {
      return open(null,'Нет данных о возрасте этого счёта. В CSV указан возраст отправителя на момент перевода.')
    }
    return open(null,operation[0]+' · возраст отправителя '+operation[2]+' — '+operation[7]+' дн.')
  }
  if (command && target && /открой|перейди/.test(q) && !/риск|причин|сумм/.test(q)) {
    const page = row ? 'transactions' : 'accounts'
    return open(page+'.html?selected='+encodeURIComponent(target),target)
  }
  if (command && target && links.has(target) && !/отчет|причин|риск|сумм/.test(q))
    return open(links.get(target),target)
  if (row && context.rows?.some(r=>r[0]===target)) {
    const item = analysisFor(row,batch)
    if (/отчет|сводк|расчет/.test(q)) return {...result,answer:item}
    if (/сумм|сколько денег/.test(q)) return open(null,target+' · '+row[4]+' ₸')
    if (/балл|скор|оценк|риск|причин|почему|ml/.test(q)) return open(null,item)
  }
  if (account && /сводк|отчет|максимальн|сколько|сумм|риск|балл|почему|причин|опасн|подозр/.test(q)) {
    const reason = account.reasons?.slice(0,3).join('. ')
    const risk = account.operation ? 'Риск '+account.risk+'/100 — максимум по операции '+account.operation+
      (reason ? '. '+reason : '. Причины не указаны.') : 'Нет данных об оценке риска.'
    return open(null,target+' · '+risk+'\nОпераций — '+account.count+'. Получено '+account.incoming+' ₸, отправлено '+account.outgoing+' ₸.')
  }
  if (/как читать риск|что такое риск/.test(q))
    return open(null,'0–39 — низкий риск, 40–69 — средний, 70–100 — высокий. Правила дают 90% оценки, ML — 10%.')
  return result
}

function analysisFor(row,batch) {
  const item = batch.analysis?.[row[0]]
  const factors = item?.reasons?.slice(0,2).map(r=>r.label).join(', ')
  return row[0]+' · '+row[2]+' → '+row[3]+' · '+row[4]+' ₸\nРиск '+(row[8] ?? 'нет данных')+
    ' · правила '+(item?.rules ?? 'нет данных')+' · ML '+(item?.ml ?? 'нет данных')+
    (factors ? '\n'+factors : '')
}

export async function ask(question,onSaved) {
  const view = currentView()
  const batch = await readBatch()
  const scope = batch?.chatId || batch?.name || 'empty'
  const previous = historyItems().filter(item=>item.scope===scope || item.scope?.startsWith(scope+':'))
  const history = previous.slice(-6).map(({role,text})=>({role,text:text.slice(0,1800)}))
  const lastChain = previous.slice().reverse().flatMap(item=>item.actions || [])
    .find(action=>action.href?.startsWith('graph.html?step='))
  if (lastChain) view.lastSteps = new URLSearchParams(lastChain.href.split('?')[1]).getAll('step')
  view.lastTarget = previous.slice().reverse().find(item=>item.target)?.target
  const {context,links,actions,local,answer,href} = resolveRequest(batch,view,question)
  if (context) limitContext(context)
  save({role:'user',text:question,scope})
  onSaved()
  let data = {answer}
  if (!answer) {
    try {
      const response = await fetch('/api/chat',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({question,history,context}),signal:AbortSignal.timeout(45000)
      })
      data = await response.json()
    } catch {
      data = {error:'busy',retryAfter:15}
    }
  }
  if (data.retryAfter) localStorage.setItem(cooldownKey,Date.now()+data.retryAfter*1000)
  const fallback = /как читать риск|что такое риск/i.test(question)
    ? 'Риск 0–39 — низкий, 40–69 — средний, 70–100 — высокий. Правила дают 90% оценки, ML — 10%.'
    : local
  // Free-form prose may cite known identifiers, but cannot supply measurements.
  const prose = data.answer || ''
  const remaining = prose.replace(/[\p{L}\d_-]+/gu,word=>links.has(word) ? '' : word)
  const text = answer || (/\d/.test(remaining) ? 'Нет подтверждённых данных для такого ответа.' :
    prose.trim().slice(0,500)) || fallback || 'Нет данных для ответа.'
  const source = data.answer ? 'Секки' : data.error === 'missing_key' ? 'Локальный разбор · Gemini не подключён' :
    'Локальный разбор · Gemini недоступен'
  const references = [...links].filter(([id])=>text.includes(id))
  save({role:'assistant',scope,text,source,target:context?.selected,actions:answer ? actions : [],references})
  if (href) {
    const destination = new URL(href,location.href)
    if (destination.href !== location.href) location.assign(destination.href)
  }
}
