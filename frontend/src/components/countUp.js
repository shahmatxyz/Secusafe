import {reducedMotion} from './panels.js'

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

export {countUp}
