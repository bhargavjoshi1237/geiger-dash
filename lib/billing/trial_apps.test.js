import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveTrialApps, TRIAL_APPS } from './trial_apps.js'
import { getPlan } from '../pricing/plans.js'

const basic = getPlan('basic')

test('a pick within the plan is saved with Notes added', () => {
  assert.deepEqual(resolveTrialApps(['flow', 'grey'], basic), { products: ['flow', 'grey', 'notes'] })
  assert.deepEqual(resolveTrialApps(['grey'], basic), { products: ['grey', 'notes'] })
})

test('more apps than the plan includes are refused', () => {
  assert.deepEqual(resolveTrialApps(['flow', 'events'], basic), { error: 'too_many_apps' })
  assert.deepEqual(resolveTrialApps(['grey', 'content'], basic), { error: 'too_many_apps' })
})

test('an empty or unknown pick is refused', () => {
  for (const pick of [undefined, [], ['notes'], ['docs'], ['pods'], ['comms'], ['oauth'], 'flow']) {
    assert.deepEqual(resolveTrialApps(pick, basic), { error: 'no_apps' })
  }
})

test('every app on offer belongs to a group the picker shows', () => {
  assert.ok(TRIAL_APPS.length > 0)
  assert.ok(TRIAL_APPS.every((app) => ['core', 'addon'].includes(app.group)))
})
