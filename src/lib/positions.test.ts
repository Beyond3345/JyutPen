import { test } from 'node:test'
import assert from 'node:assert/strict'
import { groupAt, initialSpan, localDay, spanKey, widened } from './positions.ts'
import type { Row } from './types.ts'

// 我 | 銀行 (dictionary word) 。
const row = {
  kind: 'sentence',
  segs: [[0], [1, 2]],
  items: [['我', 0], ['銀', 1], ['行', 1], ['。', null]].map(([c, seg]) => ({ c, seg, cjk: c !== '。', src: 'auto', key: null, at: null })),
} as unknown as Row

test('a click takes the word, or the character alone', () => {
  assert.deepEqual(initialSpan(row, 2), [1, 2])
  assert.deepEqual(initialSpan(row, 0), [0])
  assert.deepEqual(initialSpan({ ...row, kind: 'word' } as Row, 0), [0, 1, 2])
  assert.deepEqual(groupAt(row, 1), [1, 2])
  assert.equal(groupAt(row, 2), null)
  assert.equal(spanKey(row, [1, 2]), '銀行')
})

test('a span widens by whole words and stops at punctuation and the ends', () => {
  assert.deepEqual(widened(row, [0], 1), [0, 1, 2])
  assert.deepEqual(widened(row, [1, 2], -1), [0, 1, 2])
  assert.equal(widened(row, [1, 2], 1), null)
  assert.equal(widened(row, [0], -1), null)
})

test('the date of an export is the local one', () => {
  // half past midnight local time, which east of Greenwich is the day before in UTC
  assert.equal(localDay(new Date(2026, 0, 5, 0, 30)), '2026-01-05')
})
