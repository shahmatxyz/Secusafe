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

function fitLabels(plot,focusIds) {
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

export {spread,fitLabels}
