import '../components/navigation.js'
import {narrow,setPanel,reducedMotion} from '../components/panels.js'
import {countUp} from '../components/countUp.js'
import {schema,summarize} from '../services/csv.js'
import {scoreBatch,encodeBatch,prepareExport,readBatch} from '../services/analysis.js'

const picker = document.querySelector('#csv')
const zone = document.querySelector('#drop')
const statusText = document.querySelector('#notice')
const report = document.querySelector('#summary')

let revision = 0
async function load(files) {
  const request = ++revision
  report.hidden = true
  zone.setAttribute('aria-busy','true')
  statusText.textContent = 'Чтение файла…'
  try {
    if (files === 'demo') {
      const response = await fetch('transactions.csv')
      if (!response.ok) throw Error('Не удалось загрузить демоданные.')
      files = [new File([await response.blob()], 'transactions.csv')]
    }
    if (files.length !== 1) throw Error('Выберите один файл в формате CSV.')
    const file = files[0]
    const bytes = await file.arrayBuffer()
    if (request !== revision) return
    let text
    try { text = new TextDecoder('utf-8',{fatal:true}).decode(bytes) }
    catch { text = new TextDecoder('windows-1251').decode(bytes) }
    const batch = {...summarize(text), name:file.name, chatId:crypto.randomUUID()}
    statusText.textContent = 'Расчёт риска…'
    await scoreBatch(batch)
    if (request !== revision) return
    statusText.textContent = 'Сохранение результатов…'
    const packed = await encodeBatch(batch)
    if (request !== revision) return
    sessionStorage.setItem('secusafe.batch', packed)
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith('secusafe.marks:') || key.startsWith('secusafe.view:') || key.startsWith('secusafe.last:')) sessionStorage.removeItem(key)
    }
    display(batch)
    statusText.textContent = ''
  } catch (error) {
    if (request !== revision) return
    report.hidden = !sessionStorage.getItem('secusafe.batch')
    statusText.textContent = error.name === 'QuotaExceededError' ? 'Недостаточно места в браузере для этой таблицы.'
      : error instanceof TypeError ? 'Сервис анализа недоступен. Повторите попытку позже.' : error.message
  } finally {
    if (request === revision) zone.removeAttribute('aria-busy')
  }
}
zone.onclick = e => {
  if (e.target.closest('#demo')) return load('demo')
  if (!e.target.closest('#format')) picker.click()
}
picker.onchange = () => {
  if (picker.files.length) load(picker.files)
  picker.value = ''
}
for (const type of ['dragover','drop']) window.addEventListener(type,e=>e.preventDefault())
zone.ondragover = () => zone.classList.add('over')
zone.ondragleave = e => {
  if (!zone.contains(e.relatedTarget)) zone.classList.remove('over')
}
zone.ondrop = e => {
  zone.classList.remove('over')
  load(e.dataTransfer.files)
}

const guide = document.querySelector('#guide')
for (const [name, label, example] of schema) {
  const term = document.createElement('dt')
  term.textContent = name
  const detail = document.createElement('dd')
  const sample = document.createElement('span')
  sample.textContent = example
  detail.append(label,sample)
  guide.querySelector('dl').append(term,detail)
}
document.querySelector('#format').onclick = () => {
  if (narrow.matches) setPanel(0,false)
  guide.hidden = false
  setPanel(1,true)
  guide.scrollTop = 0
}
function display(batch) {
  report.querySelectorAll('dd').forEach((el,i)=>countUp(el,batch.values[i]))
  document.querySelector('#filename').textContent = batch.name
  document.querySelector('#choose').textContent = 'Заменить файл'
  const download = report.querySelector('#export')
  prepareExport(download, batch.records)
  report.hidden = false
  if (!reducedMotion.matches) {
    download.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],
      {duration:320,delay:120,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'})
  }
}
readBatch().then(saved=>{
  if (saved && !revision) display(saved)
}).catch(()=>{statusText.textContent='Не удалось прочитать предыдущую загрузку. Выберите CSV ещё раз.'})
