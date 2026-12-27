import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {summarize} from '../src/services/csv.js'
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
