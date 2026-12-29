import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizePricingConfig, validatePricingConfig } from './config.js'

test('a version published while AI credits were a usage preset still loads and can be published again', () => {
  const config = normalizePricingConfig({ usageSteps: { storage: [60, 300], aiCredits: [1000, 5000] }, usageRates: { aiPer1000: 12 } })
  assert.deepEqual(config.usageSteps, { storage: [60, 300], emails: [10000, 100000], edgeData: [100, 1000] })
  assert.equal(config.usageRates.aiPer1000, 12)
  assert.deepEqual(validatePricingConfig(config), [])
})
