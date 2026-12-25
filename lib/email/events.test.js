import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanCalendarFiles, cleanEmailHeaders, toProductEvent } from './events.js'

test('only known headers pass, in their usual spelling', () => {
  assert.deepEqual(
    cleanEmailHeaders({ 'list-unsubscribe': ' <https://geiger.studio/u/1> ', Bcc: 'a@b.co', 'In-Reply-To': '<1@geiger.studio>' }),
    { 'List-Unsubscribe': '<https://geiger.studio/u/1>', 'In-Reply-To': '<1@geiger.studio>' },
  )
})

test('a value with a line break is refused', () => {
  assert.deepEqual(cleanEmailHeaders({ References: '<1@x>\r\nBcc: a@b.co' }), {})
  assert.deepEqual(cleanEmailHeaders(null), {})
  assert.deepEqual(cleanEmailHeaders(['x']), {})
})

test('a permanent bounce is hard, anything else is soft', () => {
  const bounce = (type) => ({ type: 'email.bounced', created_at: '2026-12-23T00:00:00Z', data: { email_id: 'e1', to: ['a@b.co'], bounce: { type, message: 'No such user' } } })
  assert.equal(toProductEvent(bounce('Permanent')).bounceType, 'hard')
  assert.equal(toProductEvent(bounce('Transient')).bounceType, 'soft')
  assert.equal(toProductEvent(bounce('Undetermined')).bounceType, 'soft')
  assert.equal(toProductEvent(bounce('Permanent')).reason, 'No such user')
})

test('complaints and deliveries map, other events are dropped', () => {
  assert.equal(toProductEvent({ type: 'email.complained', data: { email_id: 'e1', to: ['a@b.co'] } }).type, 'complained')
  assert.equal(toProductEvent({ type: 'email.delivered', data: { email_id: 'e1', to: ['a@b.co'] } }).bounceType, null)
  assert.equal(toProductEvent({ type: 'email.opened', data: { email_id: 'e1' } }), null)
  assert.equal(toProductEvent({ type: 'email.bounced', data: {} }), null)
})

test('only calendar files are attached, five at most', () => {
  const file = { filename: 'team-meeting.ics', content: 'QkVHSU4=' }
  assert.deepEqual(cleanCalendarFiles([file, { ...file, path: 'https://a.test/x' }]).map((f) => Object.keys(f)), [['filename', 'content', 'contentType'], ['filename', 'content', 'contentType']])
  assert.equal(cleanCalendarFiles([{ ...file, filename: 'invoice.exe' }, { ...file, filename: '../x.ics' }, { ...file, filename: 'a\r\nb.ics' }, { ...file, content: 5 }, null]).length, 0)
  assert.equal(cleanCalendarFiles([{ ...file, content: 'A'.repeat(1_000_001) }]).length, 0)
  assert.equal(cleanCalendarFiles(Array(9).fill(file)).length, 5)
  assert.deepEqual(cleanCalendarFiles('x'), [])
})
