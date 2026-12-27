import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {summarize} from '../src/services/csv.js'
import {pageData} from '../src/services/assistant.js'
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


test('Assistant restricts accounts to aggregate facts and links an ordered graph path', () => {
  const records = [
    ['TX1','2026-01-01 10:00:00','ACC1','ACC2','100','web','City','30',90],
    ['TX2','2026-01-01 10:10:00','ACC2','ACC3','90','web','City','30',80]
  ]
  const batch = {records,analysis:{TX1:{rules:95,ml:45,reasons:[]}}}
  const account = pageData(batch,{page:'accounts',visible:new Set(['ACC2'])},'ACC2')
  assert.equal(account.context.accounts[0].incoming,100)
  assert.equal(account.context.accounts[0].outgoing,90)
  assert.ok(!JSON.stringify(account.context).includes('TX1'))
  const view = {page:'transactions',visible:new Set(['TX1','TX2']),selected:'TX1'}
  const chain = pageData(batch,view,'Найди цепочку')
  assert.equal(chain.actions[0].href,'graph.html?step=TX1&step=TX2')
  assert.equal(chain.links.get('ACC2'),'accounts.html?selected=ACC2')
  assert.equal(pageData(batch,view,'Отчёт').context.evidence[0].ml,45)
  assert.equal(pageData(batch,view,'Первые 5').context.top[0].id,'TX1')
})
