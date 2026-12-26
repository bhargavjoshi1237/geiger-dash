import test from 'node:test'
import assert from 'node:assert/strict'
import { toConsentRecord } from './record.mjs'

const valid = { subjectId: 'sub_1234567890', measurement: true, model: 'opt-in', policyId: 'europe_opt_in', country: 'DE', region: 'BE', gpc: false }

test('a real choice becomes a row', () => {
  const row = toConsentRecord(valid)
  assert.equal(row.subject_id, 'sub_1234567890')
  assert.equal(row.measurement, true)
  assert.equal(row.country, 'DE')
})

test('anything that is not a choice is refused', () => {
  for (const bad of [null, {}, { ...valid, measurement: 'yes' }, { ...valid, model: 'x' }, { ...valid, subjectId: "'; drop" }]) {
    assert.equal(toConsentRecord(bad), null)
  }
})

test('unexpected location text is dropped, not stored', () => {
  assert.equal(toConsentRecord({ ...valid, country: '<script>' }).country, null)
})
