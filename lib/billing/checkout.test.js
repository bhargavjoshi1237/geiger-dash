import test from 'node:test'
import assert from 'node:assert/strict'
import { createPricing, planSnapshot } from '../pricing/plans.js'
import { getOrgEntitlements } from './entitlements.js'
import { fakeShop, silence } from './test_world.js'

const { createCheckoutAction } = await import('../../app/pricing/actions.js')
const { completeCheckout } = await import('./store.js')

const included = { projects: 1, seats: 5, storage: 5, bandwidth: 25, edgeData: 0, emails: 0 }
const buy = (input) => createCheckoutAction({ organizationId: 'org-1', planId: 'basic', selectedProducts: ['flow', 'notes'], pricingVersionId: 'v1', ...input })

// An org on Basic with 1,000 extra credits bought inside the plan and just over 15 days to go.
const withExtraCredits = () => ({
  subscription: {
    planKey: 'basic',
    billingInterval: 'month',
    status: 'active',
    products: ['flow', 'notes'],
    metrics: { ...included, aiCredits: 1250 },
    amountTotal: 3900,
    planSnapshot: planSnapshot(createPricing().getPlan('basic')),
    currentPeriodEnd: new Date(Date.now() + 15.1 * 86400000).toISOString(),
  },
})

test('a plan is bought for its own price and saved with its own credits', async () => {
  const { db, sessions } = fakeShop()
  assert.equal((await buy({ metrics: included })).url, 'https://checkout.stripe.test/1')
  const { input } = sessions[0]
  assert.deepEqual([input.line_items[0].price_data.unit_amount, input.metadata.planId, input.metadata.organizationId], [2900, 'basic', 'org-1'])
  assert.equal(input.success_url, 'https://geiger.test/pricing/success?session_id={CHECKOUT_SESSION_ID}')
  assert.deepEqual(db.tables.purchases[0].metrics, { ...included, aiCredits: 250 })
})

test('a page from before credits left the plan is refreshed, never charged a total it did not show', async () => {
  const { sessions } = fakeShop()
  assert.deepEqual(await buy({ metrics: { ...included, aiCredits: 1250 } }), { error: 'price_changed' })
  fakeShop({ metadata: withExtraCredits() })
  assert.deepEqual(await buy({ metrics: { ...included, projects: 3, aiCredits: 6250 } }), { error: 'price_changed' })
  assert.equal(sessions.length, 0)
})

test('an org with extra credits pays only for its change and keeps them', async () => {
  const metadata = withExtraCredits()
  const ends = metadata.subscription.currentPeriodEnd
  const { db, sessions } = fakeShop({ metadata })
  assert.ok((await buy({ metrics: { ...included, projects: 3, aiCredits: 1250 } })).url)
  assert.equal(sessions[0].input.line_items[0].price_data.unit_amount, 500)

  assert.equal(await completeCheckout({ sessionId: 'cs_1' }), 'done')
  const org = db.tables.organizations[0]
  assert.deepEqual([org.metadata.subscription.metrics.aiCredits, org.metadata.subscription.amountTotal, org.metadata.subscription.currentPeriodEnd], [1250, 4900, ends])
  assert.equal(getOrgEntitlements(org).extraCredits, 1000)
})

test('an order that could not be saved is never sent to payment', async (t) => {
  silence(t)
  const { sessions } = fakeShop({ fail: new Set(['payments.upsert']) })
  assert.deepEqual(await buy({ metrics: included }), { error: 'session_failed' })
  assert.equal(sessions.length, 0)
})
