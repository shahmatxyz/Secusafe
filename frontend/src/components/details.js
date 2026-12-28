import {riskBand, riskLabels} from '../types/analysis.js'
import {countUp} from './countUp.js'
import {renderReasons} from './reasons.js'

export function favoriteButton(id,account,onChange) {
  const key = 'secusafe.marks:' + (account ? 'account:' : 'transaction:') + id
  const star = document.createElement('button')
  star.type = 'button'
  star.className = 'star'
  star.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-linejoin="round" d="m12 2 3 6.5 7 1-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-1Z"/></svg>'
  star.dataset.mark = key
  function refresh() {
    const saved = !!sessionStorage.getItem(key)?.includes('star')
    star.setAttribute('aria-pressed',saved)
    star.title = saved ? 'Убрать из избранного' : 'Добавить в избранное'
    star.setAttribute('aria-label',star.title+' · '+id)
  }
  refresh()
  star.onchange = () => {
    refresh()
    onChange?.()
  }
  star.onclick = event => {
    event.stopPropagation()
    const state = sessionStorage.getItem(key) || ''
    const next = state.includes('star') ? state.replace('star','') : 'star'+state
    if (next) sessionStorage.setItem(key,next)
    else sessionStorage.removeItem(key)
    for (const button of document.querySelectorAll('.star[data-mark]')) {
      if (button.dataset.mark === key) button.dispatchEvent(new Event('change'))
    }
  }
  return star
}

function fillAccountCard(card,id,nearby,batch) {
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
  card.querySelector('h2').append(favoriteButton(id,true))
  const values = [nearby.length,total(3),total(2),nearby.reduce((max,r)=>Math.max(max,r[8]),0)+' / 100',nearby.filter(r=>r[8]>=70).length]
  card.querySelectorAll('dd')[3].dataset.risk = riskBand(nearby.reduce((max,r)=>Math.max(max,r[8]),0))
  card.querySelectorAll('dd').forEach((cell,i)=>cell.textContent=values[i])
  const peak = nearby.reduce((a,b)=>a[8]>=b[8]?a:b)
  renderReasons(card.querySelector('.reasons'),peak,batch.analysis?.[peak[0]],nearby)
  card.querySelector('.allOperations').href = 'accounts.html?account=' + encodeURIComponent(id)
}

function fillTransactionCard(details,record,analysis = {}) {
  const [id,time,from,to,amount,,,,score] = record
  const heading = details.querySelector('h2')
  heading.querySelector('span').textContent = id
  heading.querySelector('.star')?.remove()
  heading.append(favoriteButton(id,false))
  const level = riskLabels[riskBand(score)]
  const values = [score ?? '—',level,analysis.rules,analysis.ml,from,to,amount + ' ₸',time]
  details.querySelectorAll('dd').forEach((cell,i)=>cell.textContent = values[i])
  const scoreCell = details.querySelector('.scoreValue')
  scoreCell.dataset.risk = riskBand(score)
  countUp(scoreCell,values[0],650)
  details.querySelector('.breakdown').open = false
  renderReasons(details.querySelector('.reasons'),record,analysis)
  details.querySelector('.related').href = 'transactions.html?related=' + encodeURIComponent(id)
  details.hidden = false
}

export {fillAccountCard, fillTransactionCard}
