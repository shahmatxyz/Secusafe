import {previousView,narrow,setPanel} from '../components/panels.js'
import {visitGraph} from '../components/navigation.js'
import {fillAccountCard,fillTransactionCard} from '../components/details.js'
import {riskBand} from '../types/analysis.js'
import {readBatch} from '../services/analysis.js'
import {postJson} from '../services/apiClient.js'
import {findChains} from '../services/chains.js'
import {spread,fitLabels} from '../components/graphLayout.js'

const plot = document.querySelector('#plot')
const caption = document.querySelector('#caption')
const mode = document.querySelector('#mode')
const flagged = document.querySelector('#flagged')
let batchData, records = [], chains = []
const resetGraph = document.querySelector('#resetGraph')
let target, focusIds, nearby
let restoringGraph = true
mode.value = previousView.mode || 'spring'
flagged.checked = !!previousView.flagged

const chainBox = document.querySelector('#chainBox')
const highlight = document.querySelector('#highlight')
let candidates = [], chainIndex = 0, isolated = false
function updateChain() {
  const path = candidates[chainIndex]
  if (plot.assistantView) plot.assistantView.chain = path?.map(row=>row[0])
  chainBox.hidden = !records.length
  document.querySelector('#chainBody').hidden = !path
  document.querySelector('#chainTitle').textContent = path ? 'Возможная цепочка' : 'Подходящих цепочек не найдено'
  document.querySelector('#nextPath').hidden = candidates.length < 2
  if (!path) return
  document.querySelector('#nextPath').textContent = (chainIndex+1)+' / '+candidates.length+'  →'
  document.querySelector('#route').textContent = [path[0][2],...path.map(r=>r[3])].join(' → ')
  const ids = document.querySelector('#pathIds')
  ids.replaceChildren('Операции: ')
  const query = new URLSearchParams()
  for (const row of path) query.append('step',row[0])
  path.forEach((row,i)=>{
    const a = document.createElement('a')
    a.textContent = row[0]
    a.href = 'transactions.html?'+query+'&selected='+encodeURIComponent(row[0])
    if (i) ids.append(' → ')
    ids.append(a)
  })
  highlight.textContent = isolated ? 'Вернуть граф' : 'Выделить цепочку'
  highlight.setAttribute('aria-pressed',isolated)
}
highlight.onclick = ()=>{isolated=!isolated; updateChain(); refresh()}
document.querySelector('#nextPath').onclick = ()=>{
  chainIndex=(chainIndex+1)%candidates.length
  updateChain()
  if (isolated) refresh()
}

function showAccount(id) {
  const card = document.querySelector('#accountInfo')
  card.hidden = !id || !nearby.length
  if (card.hidden) return
  fillAccountCard(card,id,nearby,batchData)
  if (restoringGraph && previousView.open === false) return
  if (narrow.matches) setPanel(0,false)
  setPanel(1,true)
  card.parentElement.scrollTop = 0
}
function setFocus() {
  const params = new URLSearchParams(location.search)
  target = records.find(r=>r[0] === params.get('transaction'))
  const account = params.get('account')
  focusIds = new Set(target ? target.slice(2,4) : account ? [account] : [])
  nearby = records.filter(r=>!focusIds.size || focusIds.has(r[2]) || focusIds.has(r[3]))
  document.querySelector('main h2').textContent = target ? 'Связи операции '+target[0] : account ? 'Связи счёта '+account : 'Граф связей'
  const card = document.querySelector('#details')
  card.hidden = !target
  showAccount(target ? null : account)
  if (target) {
    fillTransactionCard(card,target,batchData.analysis?.[target[0]])
    card.querySelector('a').href = 'transactions.html?selected=' + encodeURIComponent(target[0])
    if (!restoringGraph || previousView.open !== false) {
      if (narrow.matches) setPanel(0,false)
      setPanel(1,true)
    }
    card.parentElement.scrollTop = 0
  }
  isolated = false
  chainIndex = 0
  candidates = []
  const covered = new Set()
  for (const path of chains) {
    if (target ? !path.includes(target) : account && !path.some(r=>r[2]===account || r[3]===account)) continue
    if (path.every(r=>covered.has(r))) continue
    candidates.push(path)
    path.forEach(r=>covered.add(r))
  }
  const steps = params.getAll('step')
  if (steps.length) {
    let path
    for (const candidate of chains) {
      const start = candidate.findIndex(row => row[0] === steps[0])
      if (start >= 0 && steps.every((id,i) => candidate[start+i]?.[0] === id)) {
        path = candidate.slice(start,start+steps.length)
        break
      }
    }
    if (path) {
      candidates = [path,...candidates.filter(item => item.length !== path.length || item.some((row,i)=>row !== path[i]))]
      isolated = true
    }
  }
  updateChain()
  resetGraph.hidden = !focusIds.size && !isolated
  refresh()
}
function focusGraph(key,id) {
  const url = new URL(location.href)
  url.search = ''
  if (key) url.searchParams.set(key,id)
  const path = history.state?.trail || []
  if (url.href !== location.href) history.pushState(null,'',url)
  visitGraph(path)
  setFocus()
}
resetGraph.onclick = ()=>{flagged.checked=false; focusGraph()}
window.addEventListener('popstate',setFocus)
document.querySelector('#settings').onclick = ()=>{
  if (narrow.matches) setPanel(0,false)
  setPanel(1,true)
  document.querySelector('#mode').scrollIntoView({block:'center'})
}
let revision = 0

async function draw() {
  const request = ++revision
  const rows = isolated ? candidates[chainIndex] : nearby.filter(r=>!flagged.checked || r[8]>=70)
  plot.assistantView = {
    ids:rows.map(row => row[0]), chain:candidates[chainIndex]?.map(row => row[0]),
    isolated, mode:mode.value, highRiskOnly:flagged.checked
  }
  if (!rows.length) {
    if (plot.data) Plotly.purge(plot)
    caption.textContent = records.length ? 'Нет операций с таким риском' : 'Загрузите CSV-файл в разделе «Загрузка данных»'
    return
  }
  const ids = [...new Set(rows.flatMap(r=>r.slice(2,4)))]
  const index = new Map(ids.map((id,i)=>[id,i]))
  const edges = rows.map(r=>[index.get(r[2]),index.get(r[3])])
  const layouts = await postJson('/api/layout',edges)
  if (request !== revision) return
  const pos = layouts[mode.value]
  if (mode.value === 'spring' && ids.length <= 40) spread(Object.values(pos))
  if (isolated) ids.forEach((_,i)=>{
    pos[i] = plot.clientWidth<550 ? [0,1-2*i/(ids.length-1)] : [-1+2*i/(ids.length-1),i%2 ? .16 : -.16]
  })
  const risks = ids.map(()=>0)
  const counts = ids.map(()=>0)
  const traces = ['#525561','#e8b954','#de7064','#eef3ff'].map((color,i)=>({
    type:'scatter', mode:'lines+markers', x:[],y:[], hoverinfo:'skip',
    line:{color,width:[1,1.35,1.5,3][i]},opacity:[.45,.7,.76,1][i],
    marker:{symbol:'arrow',angleref:'previous',size:[],color,line:{width:0}}
  }))
  edges.forEach(([a,b],i)=>{
    const row = rows[i]
    for (const k of new Set([a,b])) {
      risks[k]=Math.max(risks[k],row[8])
      counts[k]++
    }
    const trace = traces[isolated || row===target ? 3 : ['low','medium','high'].indexOf(riskBand(row[8]))]
    const [x,y]=pos[a], [u,v]=pos[b]
    trace.x.push(x,x+(u-x)*.65,u,null)
    trace.y.push(y,y+(v-y)*.65,v,null)
    trace.marker.size.push(0,isolated || row===target?15:8,0,0)
  })
  const escape = s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  traces.push({type:'scatter',mode:'markers',
    x:edges.map(([a,b])=>pos[a][0]*.35+pos[b][0]*.65),
    y:edges.map(([a,b])=>pos[a][1]*.35+pos[b][1]*.65),
    marker:{size:12,opacity:0},hoverinfo:'text',hovertext:rows.map(r=>escape(r[0]))})
  traces.push({type:'scatter',mode:'markers+text',x:ids.map((_,i)=>pos[i][0]),y:ids.map((_,i)=>pos[i][1]),
    text:ids.map(id=>ids.length<=24 || focusIds.has(id)?escape(id):''),textposition:isolated && plot.clientWidth<550?'middle right':'top center',textfont:{size:12,weight:400},
    hovertext:ids.map((id,i)=>escape(id)+'<br>Операций: '+counts[i]+'<br>Макс. риск: '+risks[i]),hoverinfo:'text',
    marker:{size:counts.map(n=>Math.min(30,10+Math.sqrt(n)*2)),color:risks.map(n=>({high:'#ff826f',medium:'#f3c45f',low:'#68c6a4'})[riskBand(n)]),
      line:{color:'#fff',width:ids.map(id=>focusIds.has(id)?3:0)}}})
  caption.textContent = 'Счетов: '+ids.length+' · Операций: '+rows.length
  const axis = {visible:false,range:[-1.18,1.18]}
  const savedAxes = restoringGraph && previousView.x && previousView.y
  restoringGraph = false
  await Plotly.react(plot,traces,{showlegend:false,dragmode:'pan',hovermode:'closest',
    paper_bgcolor:'#131316',plot_bgcolor:'#131316',font:{color:'#eee',family:'Inter, sans-serif'},
    margin:{l:8,r:8,t:10,b:10},xaxis:{...axis,range:savedAxes?previousView.x:axis.range},yaxis:{...axis,range:savedAxes?previousView.y:axis.range,scaleanchor:isolated?false:'x'}},
    {displaylogo:false,scrollZoom:true,displayModeBar:false})
  fitLabels(plot,focusIds)
  plot.removeAllListeners('plotly_afterplot')
  plot.on('plotly_afterplot',()=>fitLabels(plot,focusIds))
  plot.removeAllListeners('plotly_click')
  plot.on('plotly_click',e=>{
    const p=e.points[0]
    if (p.curveNumber===5) focusGraph('account',ids[p.pointNumber])
    if (p.curveNumber===4) focusGraph('transaction',rows[p.pointNumber][0])
  })
}
function refresh() {
  draw().catch(err=>{console.error(err);caption.textContent='Не удалось построить граф'})
}
new ResizeObserver(()=>{if(plot.data) Plotly.Plots.resize(plot)}).observe(plot)
mode.onchange=flagged.onchange=refresh
async function startGraph() {
  batchData = await readBatch()
  records = batchData?.records || []
  chains = findChains(records)
  setFocus()
}
startGraph().catch(error=>{caption.textContent=error.message})
