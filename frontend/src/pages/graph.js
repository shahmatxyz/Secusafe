const plot = document.querySelector('#plot')
const caption = document.querySelector('#caption')
const mode = document.querySelector('#mode')
const flagged = document.querySelector('#flagged')
const batchData = JSON.parse(sessionStorage.getItem('secusafe.batch'))
const records = batchData?.records || []
const resetGraph = document.querySelector('#resetGraph')
let target, focusIds, nearby
let restoringGraph = true
mode.value = previousView.mode || 'spring'
flagged.checked = !!previousView.flagged
function showAccount(id) {
  const card = document.querySelector('#accountInfo')
  card.hidden = !id || !nearby.length
  if (card.hidden) return
  fillAccountCard(card,id,nearby)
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
  showAccount(target ? null : account)
  resetGraph.hidden = !focusIds.size
  refresh()
}
function focusGraph(key,id) {
  const url = new URL(location.href)
  url.search = ''
  if (key) url.searchParams.set(key,id)
  if (url.href !== location.href) history.pushState(null,'',url)
  setFocus()
}
resetGraph.onclick = ()=>{flagged.checked=false; focusGraph()}
window.addEventListener('popstate',setFocus)
document.querySelector('#settings').onclick = ()=>{
  if (narrow.matches) setPanel(0,false)
  setPanel(1,true)
}
let revision = 0

// Separate nearby nodes in small networks while preserving the overall layout.
function spread(points) {
  for (let pass=0; pass<50; pass++) {
    points.forEach(([x,y],i)=>{
      for (let j=0; j<i; j++) {
        const dx=x-points[j][0], dy=y-points[j][1]
        const distance = Math.hypot(dx,dy)
        if (distance >= .29) continue
        const offset = (.29-distance)/2
        const angle = Math.atan2(dy,dx)
        for (const [k,d] of [Math.cos(angle),Math.sin(angle)].entries()) {
          points[i][k] += offset*d
          points[j][k] -= offset*d
        }
      }
    })
  }
}

function fitLabels() {
  const labels = [...plot.querySelectorAll('.textpoint text')]
  const nodes = [...plot.querySelectorAll('.scatterlayer .trace:last-child .point')].map(n=>n.getBoundingClientRect())
  const priority = el=>Number(focusIds.has(el.textContent))
  labels.sort((a,b)=>priority(b)-priority(a))
  for (const label of labels) {
    const b = label.getBoundingClientRect()
    const overlap = nodes.some(a=>a.left<b.right+3 && a.right>b.left-3 && a.top<b.bottom+2 && a.bottom>b.top-2)
    label.style.visibility = overlap ? 'hidden' : 'visible'
    if (!overlap) nodes.push(b)
  }
}

async function draw() {
  const request = ++revision
  const rows = nearby.filter(r=>!flagged.checked || r[8]>=70)
  if (!rows.length) {
    if (plot.data) Plotly.purge(plot)
    caption.textContent = records.length ? 'Нет операций с таким риском' : 'Загрузите CSV-файл в разделе «Загрузка данных»'
    return
  }
  const ids = [...new Set(rows.flatMap(r=>r.slice(2,4)))]
  const index = new Map(ids.map((id,i)=>[id,i]))
  const edges = rows.map(r=>[index.get(r[2]),index.get(r[3])])
  const res = await fetch('/api/layout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(edges)})
  if (!res.ok) throw Error()
  const layouts = await res.json()
  if (request !== revision) return
  const pos = layouts[mode.value]
  if (mode.value === 'spring' && ids.length <= 40) spread(Object.values(pos))
  const risks = ids.map(()=>0)
  const counts = ids.map(()=>0)
  const traces = ['#525561','#de7064','#eef3ff'].map((color,i)=>({
    type:'scatter', mode:'lines+markers', x:[],y:[], hoverinfo:'skip',
    line:{color,width:[1,1.5,3][i]},opacity:[.45,.76,1][i],
    marker:{symbol:'arrow',angleref:'previous',size:[],color,line:{width:0}}
  }))
  edges.forEach(([a,b],i)=>{
    const row = rows[i]
    for (const k of new Set([a,b])) {
      risks[k]=Math.max(risks[k],row[8])
      counts[k]++
    }
    const trace = traces[row===target ? 2 : row[8]>=70 ? 1 : 0]
    const [x,y]=pos[a], [u,v]=pos[b]
    trace.x.push(x,x+(u-x)*.65,u,null)
    trace.y.push(y,y+(v-y)*.65,v,null)
    trace.marker.size.push(0,row===target?15:8,0,0)
  })
  const escape = s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  traces.push({type:'scatter',mode:'markers',
    x:edges.map(([a,b])=>pos[a][0]*.35+pos[b][0]*.65),
    y:edges.map(([a,b])=>pos[a][1]*.35+pos[b][1]*.65),
    marker:{size:12,opacity:0},hoverinfo:'text',hovertext:rows.map(r=>escape(r[0]))})
  traces.push({type:'scatter',mode:'markers+text',x:ids.map((_,i)=>pos[i][0]),y:ids.map((_,i)=>pos[i][1]),
    text:ids.map(id=>ids.length<=24 || focusIds.has(id)?escape(id):''),textposition:'top center',textfont:{size:12,weight:400},
    hovertext:ids.map((id,i)=>escape(id)+'<br>Операций: '+counts[i]+'<br>Макс. риск: '+risks[i]),hoverinfo:'text',
    marker:{size:counts.map(n=>Math.min(30,10+Math.sqrt(n)*2)),color:risks.map(n=>n>=70?'#ff826f':'#68c6a4'),
      line:{color:'#fff',width:ids.map(id=>focusIds.has(id)?3:0)}}})
  caption.textContent = 'Счетов: '+ids.length+' · Операций: '+rows.length+' · Красным отмечен риск от 70'
  const axis = {visible:false,range:[-1.18,1.18]}
  const savedAxes = restoringGraph && previousView.x && previousView.y
  restoringGraph = false
  await Plotly.react(plot,traces,{showlegend:false,dragmode:'pan',hovermode:'closest',
    paper_bgcolor:'#131316',plot_bgcolor:'#131316',font:{color:'#eee',family:'Inter, sans-serif'},
    margin:{l:8,r:8,t:10,b:10},xaxis:{...axis,range:savedAxes?previousView.x:axis.range},yaxis:{...axis,range:savedAxes?previousView.y:axis.range,scaleanchor:'x'}},
    {displaylogo:false,scrollZoom:true,displayModeBar:false})
  fitLabels()
  plot.removeAllListeners('plotly_afterplot')
  plot.on('plotly_afterplot',fitLabels)
  plot.removeAllListeners('plotly_click')
  plot.on('plotly_click',e=>{
    const p=e.points[0]
    if (p.curveNumber===4) focusGraph('account',ids[p.pointNumber])
    if (p.curveNumber===3) focusGraph('transaction',rows[p.pointNumber][0])
  })
}
function refresh() {
  draw().catch(err=>{console.error(err);caption.textContent='Не удалось построить граф'})
}
new ResizeObserver(()=>{if(plot.data) Plotly.Plots.resize(plot)}).observe(plot)
mode.onchange=flagged.onchange=refresh
setFocus()
