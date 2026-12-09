import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HOUR, due, offered } from './update-timing.ts'

test('due', () => {
  const t = 1_000 * HOUR
  assert.equal(due(t, undefined), true)
  assert.equal(due(t, { time: t - 5 * HOUR, ok: true }), false)
  assert.equal(due(t, { time: t - 7 * HOUR, ok: true }), true)
  assert.equal(due(t, { time: t - 0.4 * HOUR, ok: false }), false)
  assert.equal(due(t, { time: t - 0.6 * HOUR, ok: false }), true)
})

test('offered', () => {
  assert.equal(offered(undefined, undefined, 0, 1), false)
  assert.equal(offered('2.1.0', undefined, 0, 1), true)
  assert.equal(offered('2.1.0', '2.1.0', 0, 1), false)   // skipped
  assert.equal(offered('2.1.1', '2.1.0', 0, 1), true)    // a newer one than the skipped
  assert.equal(offered('2.1.0', undefined, 5, 1), false) // later
})
