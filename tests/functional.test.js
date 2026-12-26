import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compare, sample, inspect } from '../src/check.js'
const a = sample(),
  b = sample(1)
test('Fixtures have the same prefix, both pass format checks', () => {
  assert.equal(a.slice(0, 6), b.slice(0, 6))
  for (const value of [a, b]) assert.equal(inspect(value).status, 'valid')
  assert.equal(compare(a, b).state, 'different')
})
test('Complete equality after trimming outer whitespace', () => {
  assert.equal(compare('  ' + a + '\n', a).state, 'same')
  assert.equal(compare(a, a.slice(0, -1)).state, 'invalid')
  assert.equal(compare(a, '').state, 'partial')
  assert.equal(compare('', '').state, 'empty')
})
test('No EVM addresses, URLs, invisible text, internal spaces or oversized entries', () => {
  for (const v of [
    '0x' + 'a'.repeat(40),
    'https://example.org',
    a.slice(0, 77) + ' ' + a.slice(78),
    a + '\u200b',
    'a'.repeat(5000),
    '123',
    null,
  ]) {
    assert.notEqual(inspect(v).status, 'valid')
    assert.notEqual(compare(v, v).state, 'same')
  }
})
test('The invoice and chat samples first diverge at character 92', () => {
  assert.equal(a.length, 184)
  assert.equal(b.length, 184)
  assert.equal(
    [...a].findIndex((c, i) => c !== b[i]),
    91,
  )
})
test('Reject an address with internal line breaks even if the remaining text agrees', () => {
  assert.equal(
    compare(a, a.slice(0, 20) + '\r\n' + a.slice(20)).state,
    'invalid',
  )
})
