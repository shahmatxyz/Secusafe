// Approximate paths use the engine's time and amount windows, including two-hop leads.
function findChains(rows) {
  const timed = rows.filter(r=>r[8]>=70 && r[2]!==r[3]).map(r=>{
    const iso = r[1].replace(' ','T')
    return {row:r,time:Date.parse(/^\d{4}-\d\d-\d\dT[\d:.]+$/.test(iso)?iso+'Z':iso)}
  }).filter(t=>Number.isFinite(t.time)).sort((a,b)=>a.time-b.time)
  const incoming = new Map(), paths = []
  for (const item of timed) {
    const {row:r,time} = item
    const candidates = (incoming.get(r[2]) || []).filter(p=>{
      const last = p.at(-1)
      const ratio = Number(r[4])/Number(last.row[4])
      return time>last.time && time-last.time<=7200000 && time-p[0].time<=36000000 &&
        ratio>=.78 && ratio<=1.04 && p.length<6 && !p.some(t=>t.row[2]===r[3])
    }).sort((a,b)=>b.length-a.length || b.at(-1).time-a.at(-1).time)
    const next = candidates.slice(0,8).map(p=>[...p,item])
    paths.push(...next)
    const bucket = incoming.get(r[3]) || []
    incoming.set(r[3],[...bucket.filter(p=>time-p.at(-1).time<=7200000),[item],...next])
  }
  return paths.map(path=>path.map(t=>t.row)).sort((a,b)=>b.length-a.length ||
    b.reduce((s,r)=>s+r[8],0)-a.reduce((s,r)=>s+r[8],0))
}

export {findChains}
