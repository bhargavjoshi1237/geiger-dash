import test from 'node:test'
import assert from 'node:assert/strict'
import { createPricing } from '../pricing/plans.js'
import { fakeDb, silence } from './test_world.js'

const { completeCheckout, listPurchases, startBeta, startTrial } = await import('./store.js')
globalThis.__pricing = createPricing()

const org = (subscription) => ({ id: 'org-1', metadata: { members: ['u-1'], ...(subscription ? { subscription } : {}) } })
const order = (overrides = {}) => ({
  id: 'buy-1',
  user_id: 'u-1',
  payment_id: 'pay-1',
  organization_id: 'org-1',
  plan_key: 'plus',
  billing_interval: 'month',
  products: ['flow', 'events', 'notes'],
  metrics: { projects: 5 },
  currency: 'usd',
  status: 'pending',
  ...overrides,
})
const checkout = (tables = {}) => ({
  payments: [{ id: 'pay-1', stripe_session_id: 'cs_1', status: 'pending', amount_total: 8900 }],
  purchases: [order()],
  organizations: [org()],
  user_plan: [],
  ...tables,
})

test('a paid checkout saves the plan, then closes the order', async () => {
  const db = fakeDb(checkout())
  assert.equal(await completeCheckout({ sessionId: 'cs_1', amountCents: 8900 }), 'done')
  assert.equal(db.tables.organizations[0].metadata.subscription.planKey, 'plus')
  assert.deepEqual(db.tables.organizations[0].metadata.members, ['u-1'])
  assert.equal(db.tables.user_plan[0].status, 'active')
  assert.equal(db.tables.purchases[0].status, 'completed')
  assert.equal(db.tables.payments[0].status, 'paid')
})

for (const step of ['organizations.select', 'organizations.update', 'user_plan.upsert', 'purchases.update', 'payments.update']) {
  test(`when ${step} fails the order stays open and the next call finishes it`, async (t) => {
    silence(t)
    const db = fakeDb(checkout(), new Set([step]))
    assert.equal(await completeCheckout({ sessionId: 'cs_1' }), 'failed')
    assert.equal(db.tables.payments[0].status, 'pending')
    db.fail.clear()
    assert.equal(await completeCheckout({ sessionId: 'cs_1' }), 'done')
    assert.equal(db.tables.payments[0].status, 'paid')
    assert.equal(db.tables.organizations[0].metadata.subscription.purchaseId, 'buy-1')
  })
}

test('an order left paid without its plan is finished', async () => {
  const db = fakeDb(checkout({ payments: [{ id: 'pay-1', stripe_session_id: 'cs_1', status: 'paid' }] }))
  assert.equal(await completeCheckout({ sessionId: 'cs_1' }), 'done')
  assert.equal(db.tables.organizations[0].metadata.subscription.planKey, 'plus')
})

test('finishing twice keeps the first period', async () => {
  const db = fakeDb(checkout())
  await completeCheckout({ sessionId: 'cs_1' })
  const first = db.tables.organizations[0].metadata.subscription
  db.tables.payments[0].status = 'pending'
  db.tables.purchases[0].status = 'pending'
  await new Promise((resolve) => setTimeout(resolve, 5))
  assert.equal(await completeCheckout({ sessionId: 'cs_1' }), 'done')
  assert.deepEqual(db.tables.organizations[0].metadata.subscription, first)
})

const paidUntil = (days) => new Date(Date.now() + days * 86400000).toISOString()

test('a change to a live plan keeps the end date it was priced for', async () => {
  const ends = paidUntil(12)
  const db = fakeDb(
    checkout({
      payments: [{ id: 'pay-1', stripe_session_id: 'cs_1', status: 'pending', metadata: { periodEnd: ends } }],
      organizations: [org({ planKey: 'basic', billingInterval: 'month', status: 'active', products: ['flow'], amountTotal: 2900, currentPeriodEnd: ends })],
    }),
  )
  assert.equal(await completeCheckout({ sessionId: 'cs_1' }), 'done')
  const { subscription } = db.tables.organizations[0].metadata
  assert.deepEqual([subscription.planKey, subscription.currentPeriodEnd], ['plus', ends])
  assert.equal(db.tables.user_plan[0].current_period_end, ends)
})

test('a change paid after the plan moved to a year keeps the year', async () => {
  const yearEnds = paidUntil(364)
  const db = fakeDb(
    checkout({
      payments: [{ id: 'pay-1', stripe_session_id: 'cs_1', status: 'pending', metadata: { periodEnd: paidUntil(12) } }],
      organizations: [org({ planKey: 'basic', billingInterval: 'year', status: 'active', products: ['flow'], amountTotal: 29000, yearlyMultiplier: 10, currentPeriodEnd: yearEnds })],
    }),
  )
  assert.equal(await completeCheckout({ sessionId: 'cs_1' }), 'done')
  const { subscription } = db.tables.organizations[0].metadata
  assert.deepEqual([subscription.billingInterval, subscription.currentPeriodEnd], ['year', yearEnds])
})

for (const [billing_interval, days] of [['month', 30], ['year', 365]]) {
  test(`a change paid after its plan ended starts a full ${billing_interval}`, async () => {
    const ended = paidUntil(-1)
    const db = fakeDb(
      checkout({
        payments: [{ id: 'pay-1', stripe_session_id: 'cs_1', status: 'pending', metadata: { periodEnd: ended } }],
        purchases: [order({ billing_interval })],
        organizations: [org({ planKey: 'basic', billingInterval: billing_interval, status: 'active', products: ['flow'], amountTotal: 2900, currentPeriodEnd: ended })],
      }),
    )
    assert.equal(await completeCheckout({ sessionId: 'cs_1' }), 'done')
    const { subscription } = db.tables.organizations[0].metadata
    for (const end of [subscription.currentPeriodEnd, db.tables.user_plan[0].current_period_end]) {
      assert.equal(Math.round((new Date(end) - Date.now()) / 86400000), days)
    }
  })
}

test('a late change to a plan that was renewed meanwhile keeps the renewed end date', async () => {
  const renewed = paidUntil(28)
  const db = fakeDb(
    checkout({
      payments: [{ id: 'pay-1', stripe_session_id: 'cs_1', status: 'pending', metadata: { periodEnd: paidUntil(-1) } }],
      organizations: [org({ planKey: 'basic', billingInterval: 'month', status: 'active', products: ['flow'], amountTotal: 2900, currentPeriodEnd: renewed })],
    }),
  )
  assert.equal(await completeCheckout({ sessionId: 'cs_1' }), 'done')
  assert.equal(db.tables.organizations[0].metadata.subscription.currentPeriodEnd, renewed)
})

test('a new purchase still starts a full period', async () => {
  const db = fakeDb(checkout())
  await completeCheckout({ sessionId: 'cs_1' })
  const days = (new Date(db.tables.organizations[0].metadata.subscription.currentPeriodEnd) - Date.now()) / 86400000
  assert.equal(Math.round(days), 30)
})

test('a session Dash never recorded is reported as unknown', async () => {
  fakeDb(checkout())
  assert.equal(await completeCheckout({ sessionId: 'cs_other' }), 'unknown')
})

test('a late, smaller order leaves a larger live plan alone', async (t) => {
  silence(t)
  const db = fakeDb(checkout())
  await completeCheckout({ sessionId: 'cs_1' })
  db.tables.payments.push({ id: 'pay-2', stripe_session_id: 'cs_2', status: 'pending' })
  db.tables.purchases.push(order({ id: 'buy-2', payment_id: 'pay-2', plan_key: 'basic', products: ['flow'], metrics: {} }))
  assert.equal(await completeCheckout({ sessionId: 'cs_2' }), 'done')
  assert.equal(db.tables.organizations[0].metadata.subscription.planKey, 'plus')
})

const packOrder = (plan) =>
  checkout({
    organizations: [org(plan)],
    purchases: [order({ plan_key: 'ai_credits', billing_interval: 'once', products: [], metrics: { aiCredits: 2500 } })],
  })

test('a paid credit pack is added once and leaves the plan alone', async () => {
  const plan = { planKey: 'plus', billingInterval: 'month', status: 'active', products: ['flow'], amountTotal: 7900, currentPeriodEnd: paidUntil(12) }
  const db = fakeDb(packOrder(plan))
  assert.equal(await completeCheckout({ sessionId: 'cs_1', amountCents: 2500 }), 'done')
  assert.deepEqual(db.tables.packs, [{ p_org: 'org-1', p_credits: 2500, p_payment_ref: 'cs_1', p_user: 'u-1' }])
  assert.deepEqual(db.tables.organizations[0].metadata.subscription, plan)
  assert.deepEqual(db.tables.user_plan, [])
  assert.deepEqual([db.tables.payments[0].status, db.tables.purchases[0].status], ['paid', 'completed'])

  assert.equal(await completeCheckout({ sessionId: 'cs_1' }), 'done')
  assert.equal(db.tables.packs.length, 1)
})

test('the webhook and the credits page finishing a pack together add it once', async () => {
  const db = fakeDb(packOrder())
  assert.deepEqual(await Promise.all([completeCheckout({ sessionId: 'cs_1' }), completeCheckout({ sessionId: 'cs_1' })]), ['done', 'done'])
  assert.equal(db.tables.packs.length, 1)
})

for (const step of ['ai_add_topup', 'purchases.update', 'payments.update']) {
  test(`when ${step} fails a pack stays open and the next call finishes it`, async (t) => {
    silence(t)
    const db = fakeDb(packOrder(), new Set([step]))
    assert.equal(await completeCheckout({ sessionId: 'cs_1' }), 'failed')
    assert.equal(db.tables.payments[0].status, 'pending')
    db.fail.clear()
    assert.equal(await completeCheckout({ sessionId: 'cs_1' }), 'done')
    assert.equal(db.tables.packs.length, 1)
    assert.equal(db.tables.payments[0].status, 'paid')
  })
}

test('payment history tells a pack from a plan', async () => {
  fakeDb({ purchases: [order({ metrics: { aiCredits: 1000 } }), order({ id: 'buy-2', plan_key: 'ai_credits', metrics: { aiCredits: 2500 } })] })
  assert.deepEqual((await listPurchases('u-1')).map((purchase) => purchase.creditPack), [null, 2500])
})

test('a trial unlocks the picked apps', async () => {
  const db = fakeDb({ organizations: [org()], user_plan: [] })
  assert.deepEqual(await startTrial({ userId: 'u-1', organizationId: 'org-1', apps: ['flow', 'grey'] }), { ok: true })
  const { subscription } = db.tables.organizations[0].metadata
  assert.deepEqual(subscription.products, ['flow', 'grey', 'notes'])
  assert.equal(subscription.status, 'trialing')
  assert.deepEqual(db.tables.user_plan[0].products, ['flow', 'grey', 'notes'])
})

test('a trial needs a pick, an org without a plan and an unused trial', async () => {
  fakeDb({ organizations: [org()], user_plan: [] })
  assert.deepEqual(await startTrial({ userId: 'u-1', organizationId: 'org-1', apps: [] }), { error: 'no_apps' })
  assert.deepEqual(await startTrial({ userId: 'u-1', organizationId: 'org-9', apps: ['flow'] }), { error: 'invalid_org' })

  const paid = { planKey: 'pro', status: 'active', products: ['flow'], purchaseId: 'buy-1', currentPeriodEnd: new Date(Date.now() + 1e9).toISOString() }
  const db = fakeDb({ organizations: [org(paid)], user_plan: [] })
  assert.deepEqual(await startTrial({ userId: 'u-1', organizationId: 'org-1', apps: ['flow'] }), { error: 'org_has_plan' })
  assert.equal(db.tables.organizations[0].metadata.subscription.planKey, 'pro')

  fakeDb({ organizations: [org()], user_plan: [{ user_id: 'u-1', status: 'inactive', trial_started_at: '2026-01-01' }] })
  assert.deepEqual(await startTrial({ userId: 'u-1', organizationId: 'org-1', apps: ['flow'] }), { error: 'trial_used' })
})

test('a trial that could not be recorded is not left on the organization', async (t) => {
  silence(t)
  const db = fakeDb({ organizations: [org()], user_plan: [] }, new Set(['user_plan.upsert']))
  assert.equal(await startTrial({ userId: 'u-1', organizationId: 'org-1', apps: ['flow'] }), null)
  assert.equal(db.tables.organizations[0].metadata.subscription, undefined)
})

test('a trial that started without apps can pick them once, keeping its end date', async () => {
  const ends = new Date(Date.now() + 1e9).toISOString()
  const db = fakeDb({
    organizations: [org({ planKey: 'basic', status: 'trialing', products: [], currentPeriodEnd: ends })],
    user_plan: [{ user_id: 'u-1', status: 'trialing', trial_started_at: 'x', current_period_end: ends, products: [] }],
  })
  assert.deepEqual(await startTrial({ userId: 'u-1', organizationId: 'org-1', apps: ['events'] }), { ok: true })
  const { subscription } = db.tables.organizations[0].metadata
  assert.deepEqual([subscription.products, subscription.currentPeriodEnd], [['events', 'notes'], ends])
  assert.deepEqual(db.tables.user_plan[0].products, ['events', 'notes'])
  assert.deepEqual(await startTrial({ userId: 'u-1', organizationId: 'org-1', apps: ['flow'] }), { error: 'org_on_trial' })
})

test('an organization on a trial can move to the free plan, which ends the trial', async () => {
  const db = fakeDb({ organizations: [org()], user_plan: [] })
  await startTrial({ userId: 'u-1', organizationId: 'org-1', apps: ['flow'] })
  assert.deepEqual(await startBeta({ organizationId: 'org-1', products: ['flow', 'events'] }), { ok: true })
  assert.equal(db.tables.organizations[0].metadata.subscription.planKey, 'beta')
  assert.equal(db.tables.user_plan[0].status, 'inactive')
  assert.equal(db.tables.user_plan[0].trial_started_at !== null, true)
})

test('the free plan never replaces a paid one', async () => {
  const paid = { planKey: 'plus', status: 'active', products: ['flow'], currentPeriodEnd: new Date(Date.now() + 1e9).toISOString() }
  fakeDb({ organizations: [org(paid)], user_plan: [] })
  assert.deepEqual(await startBeta({ organizationId: 'org-1', products: ['flow'] }), { error: 'already_subscribed' })
})
