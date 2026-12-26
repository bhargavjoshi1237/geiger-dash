import test from 'node:test'
import assert from 'node:assert/strict'
import { createOfflineTransport } from '@c15t/core'
import { policyRules } from './policy.mjs'

const transport = createOfflineTransport({ policyRules, acknowledgeNoRecords: true })

async function modelFor(country, region) {
  const { policyResolution } = await transport.init({ overrides: { country, region }, user: null })
  assert.equal(policyResolution.status, 'matched', `${country}-${region}`)
  assert.equal(policyResolution.policy.prompt, 'choice', `${country}-${region} shows the banner`)
  return policyResolution.policy.model
}

test('these places are asked before anything is recorded', async () => {
  for (const [country, region] of [
    ['DE'], ['FR'], ['GB'], ['NO'], ['CH'], ['IN'], ['BR'], ['KR'], ['CA', 'QC'], ['US', 'CA'],
  ]) {
    assert.equal(await modelFor(country, region), 'opt-in', `${country}-${region}`)
  }
})

test('an unknown country, US state or Canadian province is asked first', async () => {
  assert.equal(await modelFor(undefined), 'opt-in')
  assert.equal(await modelFor('US'), 'opt-in')
  assert.equal(await modelFor('CA'), 'opt-in')
})

test('elsewhere recording starts on arrival, with the banner shown', async () => {
  for (const [country, region] of [['US', 'TX'], ['US', 'NY'], ['CA', 'ON'], ['AU'], ['JP'], ['MX'], ['NG']]) {
    assert.equal(await modelFor(country, region), 'opt-out', `${country}-${region}`)
  }
})
