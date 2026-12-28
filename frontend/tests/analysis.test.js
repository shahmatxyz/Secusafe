import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {summarize} from '../src/services/csv.js'
import {pageData,resolveRequest} from '../src/services/assistant.js'
import {riskBand} from '../src/types/analysis.js'

test('Demo summary and row count', () => {
  const csv = readFileSync(new URL('../../data/transactions.csv',import.meta.url),'utf8')
  const {records, values} = summarize(csv)
  assert.equal(records.length,1000)
  assert.deepEqual(values.slice(0,2),[1000,205])
  assert.equal(values[2].replace(/\s/g,''),'52570190₸')
})

test('Reject an incomplete header', () => {
  assert.throws(()=>summarize('transaction_id,amount\nT1,100'),/sender_account/)
})

test('Risk band boundaries', () => {
  assert.deepEqual([0,39,40,69,70,100].map(riskBand),['low','low','medium','medium','high','high'])
})


test('Assistant includes both accounts and operations and links an ordered graph path', () => {
  const records = [
    ['TX1','2026-01-01 10:00:00','ACC1','ACC2','100','web','City','30',90],
    ['TX2','2026-01-01 10:10:00','ACC2','ACC3','90','web','City','30',80]
  ]
  const batch = {records,analysis:{TX1:{rules:95,ml:45,reasons:[]}}}
  const account = pageData(batch,{page:'accounts',visible:new Set(['ACC2'])},'ACC2')
  assert.equal(account.context.accounts[0].incoming,100)
  assert.equal(account.context.accounts[0].outgoing,90)
  assert.equal(account.context.rows[0][0],'TX1')
  const view = {page:'transactions',visible:new Set(['TX1','TX2']),selected:'TX1'}
  const chain = pageData(batch,view,'Найди цепочку')
  assert.equal(chain.actions[0].href,'graph.html?step=TX1&step=TX2')
  assert.equal(chain.links.get('ACC2'),'accounts.html?selected=ACC2')
  assert.equal(pageData(batch,view,'Отчёт').context.evidence[0].ml,45)
  assert.equal(pageData(batch,view,'Первые 5').context.top[0].id,'TX1')
})

test('Assistant uses the selected sender age and only opens validated chain commands', () => {
  const records = [
    ['T1','2026-01-01 10:00:00','ACC1','ACC2','100','web','City','99',90],
    ['T2','2026-01-01 10:10:00','ACC2','ACC3','90','web','City','7',80]
  ]
  const view = {page:'transactions',selected:'T1',visible:new Set(['T1','T2'])}
  const ask = question=>resolveRequest({records,analysis:{}},view,question)
  assert.match(ask('Возраст отправителя?').answer,/99 дн/)
  assert.match(ask('Сколько дней получателю?').answer,/Нет данных/)
  assert.match(ask('Возраст отправителя T2?').answer,/7 дн/)
  assert.equal(ask('Выдели цепочку').href,'graph.html?step=T1&step=T2')
  assert.equal(ask('Не открывай цепочку').href,null)
  assert.equal(ask('Выдели цепочку из 5 счетов').href,null)
  assert.equal(ask('Открой счёт ACC3').href,'accounts.html?selected=ACC3')
})

test('Sekki follows a chain across pages and explains the middle account from the whole file', () => {
  const records = [
    ['T000552','2026-11-18 19:14:28','ACC0054','ACC0141','683000','mobile','City','318',97],
    ['T000554','2026-11-18 19:30:33','ACC0141','ACC0023','646000','mobile','City','10',96]
  ]
  const batch = {records,analysis:{T000552:{rules:97,ml:98,reasons:[{code:'test',facts:[],label:'Цепочка переводов'}]}}}
  const chain = resolveRequest(batch,{page:'upload'},'выдели одну из цепочек из 3 счетов')
  const lastSteps = new URL(chain.href,'http://localhost').searchParams.getAll('step')
  assert.deepEqual(lastSteps,['T000552','T000554'])
  for (const page of ['accounts','transactions','graph','upload']) {
    const ask = q=>resolveRequest(batch,{page,lastSteps,visible:new Set(),selected:'ACC0054'},q)
    assert.equal(ask('открой счет по середине').href,'accounts.html?selected=ACC0141')
    assert.equal(ask('Сумма T000554').answer,'T000554 · 646000 ₸')
    assert.match(ask('Почему высокий риск ACC0141?').answer,/97.*T000552.*Цепочка переводов/)
    assert.match(ask('Возраст ACC0141').answer,/10 дн/)
    assert.equal(ask('Открой ACC9999').href,undefined)
  }
  const result = resolveRequest(batch,{page:'transactions',account:'ACC0141',selected:'T000554'},'почему этот счёт высоко рискованный?')
  assert.match(result.answer,/ACC0141.*97.*T000552/)
})
