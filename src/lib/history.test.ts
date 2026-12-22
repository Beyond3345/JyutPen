import { test } from 'node:test'
import assert from 'node:assert/strict'
import { History, movedRecords, type Step } from './history.ts'

function editor() {
  const h = new History<string>()
  let doc = ''
  const to = (back: boolean) => {
    const s = h.step(back, () => ({ doc, records: new Map() }))
    if (s) doc = s.doc
    return doc
  }
  return { h, type: (next: string, at: number) => { h.push(doc, at); doc = next },
    change: (next: string) => { h.push(doc); doc = next }, undo: () => to(true), redo: () => to(false) }
}

test('quick typing is one step, a pause or another change starts the next', () => {
  const e = editor()
  e.type('a', 0)
  e.type('ab', 500)
  e.type('abc', 3000)
  e.change('abc!')
  e.type('abc!d', 3100)
  assert.equal(e.undo(), 'abc!')
  assert.equal(e.undo(), 'abc')
  assert.equal(e.undo(), 'ab')
  assert.equal(e.undo(), '')
  assert.equal(e.undo(), '')
  assert.equal(e.redo(), 'ab')
  assert.equal(e.redo(), 'abc')
})

test('a new change drops what was undone, and typing after an undo is its own step', () => {
  const e = editor()
  e.type('a', 0)
  e.change('b')
  e.undo()
  e.type('ac', 100)
  assert.equal(e.redo(), 'ac')
  assert.equal(e.undo(), 'a')
})

test('the records of a step are kept with it until they are forgotten', () => {
  const h = new History<string>()
  h.push('x').records.set('c|l|0', undefined)
  h.forgetRecords()
  let seen: Step<string> | undefined
  h.step(true, to => (seen = to, { doc: 'y', records: new Map() }))
  assert.equal(seen?.records.size, 0)
})

test('records that move to where another was are all kept', async () => {
  const db = new Map<string, object>([['c|a|0', { n: 1 }], ['c|b|0', { n: 2 }]])
  for (const [k, v] of await movedRecords(async k => db.get(k), [['a', 0, 'b', 0], ['b', 0, 'c', 0]])) {
    if (v) db.set(k, v)
    else db.delete(k)
  }
  assert.deepEqual([...db], [['c|b|0', { n: 1, line: 'b', index: 0 }], ['c|c|0', { n: 2, line: 'c', index: 0 }]])
})
