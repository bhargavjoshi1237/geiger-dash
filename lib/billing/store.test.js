import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { createPricing } from '../pricing/plans.js'

const ROOT = path.resolve(import.meta.dirname, '../..')
const stub = (source) => ({ url: `data:text/javascript,${encodeURIComponent(source)}`, shortCircuit: true })

// The store reads its database client and prices through these two modules; the rest is the real code.
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '@/utils/supabase/admin') return stub('export const createAdminClient = () => globalThis.__db')
    if (specifier === '@/lib/pricing/queries') {
      return stub('export const getLivePricing = async () => globalThis.__pricing; export const getPricingForVersion = async () => globalThis.__pricing')
    }
    if (specifier.startsWith('@/')) return next(pathToFileURL(path.join(ROOT, `${specifier.slice(2)}.js`)).href, context)
    return next(specifier, context)
  },
})

const { completeCheckout, startBeta, startTrial } = await import('./store.js')
globalThis.__pricing = createPricing()

// A small stand-in for the Supabase client. `fail` names "table.operation" calls that return an error.
function fakeDb(tables, fail = new Set()) {
  const db = {
    tables,
    fail,
    from(table) {
      const filters = []
      let op = 'select'
      let values
      let one = false
      const run = () => {
        if (fail.has(`${table}.${op}`)) return { data: null, error: { message: `${table}.${op} failed` } }
        const rows = (tables[table] ??= [])
        const matches = () => rows.filter((row) => filters.every(([column, value]) => (row[column] ?? null) === value))
        let result
        if (op === 'upsert') {
          const existing = rows.find((row) => row.user_id === values.user_id)
          if (existing) Object.assign(existing, values)
          else rows.push({ ...values })
          result = [existing ?? rows.at(-1)]
        } else {
          result = matches()
          if (op === 'update') result.forEach((row) => Object.assign(row, structuredClone(values)))
        }
        return { data: one ? structuredClone(result[0] ?? null) : structuredClone(result), error: null }
      }
      const query = {
        select: () => query,
        eq: (column, value) => (filters.push([column, value]), query),
        update: (next) => ((op = 'update'), (values = next), query),
        upsert: (next) => ((op = 'upsert'), (values = next), query),
        maybeSingle: () => ((one = true), query),
        then: (resolve, reject) => Promise.resolve().then(run).then(resolve, reject),
      }
      return query
    },
  }
  globalThis.__db = db
  return db
}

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
const silence = (t) => t.mock.method(console, 'error', () => {})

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
