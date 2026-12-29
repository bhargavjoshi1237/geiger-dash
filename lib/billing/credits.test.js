import test from 'node:test'
import assert from 'node:assert/strict'
import { createPricing, DEFAULT_PRICING } from '../pricing/plans.js'
import { boughtReturnPath, creditsPath, listCreditPacks } from './credit_packs.js'
import { creditView } from './credit_view.js'
import { fakeDb, silence } from './test_world.js'

const { getAiCredits } = await import('./credits.js')
const { buyCreditsAction } = await import('../../app/org/[ORGID]/credits/actions.js')
const { POST } = await import('../../app/api/stripe/webhook/route.js')
process.env.GEIGER_STRIPE_WEBHOOK_SECRET = 'test'

const BALANCE = { active: true, allowance: 1000, used: 310.25, extra: 2500, left: 3189.75, resetsAt: '2027-01-14T09:00:00Z', recent: [{ product: 'events', credits: 310.25 }] }
const MISSING = { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.ai_credits' } }

// A signed-in member of org-1, a database and a Stripe that remembers its sessions.
function world({ balance = { data: BALANCE, error: null }, user = { id: 'u-1', email: 'sam@example.com' }, fail } = {}) {
  const db = fakeDb({ organizations: [{ id: 'org-1', name: 'Nadir', deleted_at: null, metadata: {} }] }, fail)
  const sessions = []
  globalThis.__pricing = createPricing(DEFAULT_PRICING, 'v1')
  globalThis.__member = {
    auth: { getUser: async () => ({ data: { user } }) },
    from: db.from,
    rpc: async () => balance,
  }
  globalThis.__stripe = {
    checkout: {
      sessions: {
        create: async (input) => {
          const session = { id: `cs_${sessions.length + 1}`, url: `https://checkout.stripe.test/${sessions.length + 1}`, input }
          sessions.push(session)
          return session
        },
        expire: async (id) => sessions.splice(sessions.findIndex((session) => session.id === id), 1),
      },
    },
    webhooks: { constructEvent: (body) => JSON.parse(body) },
  }
  const buy = (input) => buyCreditsAction({ organizationId: 'org-1', credits: 2500, pricingVersionId: 'v1', ...input })
  const webhook = async (session, type = 'checkout.session.completed') => {
    const paid = { id: session.id, payment_status: 'paid', payment_intent: 'pi_1', amount_total: 2500, metadata: session.input.metadata }
    const body = JSON.stringify({ type, data: { object: paid } })
    return (await POST(new Request('https://geiger.test/api/stripe/webhook', { method: 'POST', body, headers: { 'stripe-signature': 'x' } }))).status
  }
  return { db, sessions, buy, webhook }
}

test('packs cost the live rate, and none is on sale below what Stripe can charge', () => {
  assert.deepEqual(listCreditPacks({ aiPer1000: 10 }), [
    { credits: 1000, cents: 1000 },
    { credits: 2500, cents: 2500 },
    { credits: 5000, cents: 5000 },
    { credits: 10000, cents: 10000 },
  ])
  assert.deepEqual(listCreditPacks({ aiPer1000: 12.5 }).map((pack) => pack.cents), [1250, 3125, 6250, 12500])
  assert.deepEqual(listCreditPacks({ aiPer1000: 0 }), [])
})

test('the credits page keeps where a purchase started', () => {
  assert.equal(creditsPath('o1'), '/org/o1/credits')
  assert.equal(creditsPath('o1', { returnTo: '/events/x?a=1&b=2' }), '/org/o1/credits?return=%2Fevents%2Fx%3Fa%3D1%26b%3D2')
  assert.equal(creditsPath('o1', { paid: true }), '/org/o1/credits?session_id={CHECKOUT_SESSION_ID}')
  assert.equal(boughtReturnPath('/events/x?a=1#chat'), '/events/x?a=1&credits=added#chat')
})

test('a balance reads as used, included, extra and when it resets', async () => {
  world()
  const view = creditView(await getAiCredits('org-1'))
  assert.equal(view.summary, '3,189 credits left to use.')
  assert.deepEqual(view.plan, { note: 'Resets Jan 14', count: '311 of 1,000', percent: 31.1, status: '689 left', alert: false })
  assert.deepEqual([view.extra.name, view.extra.count, view.extra.alert], ['Extra credits', '2,500', false])
  assert.deepEqual(view.recent, [{ appId: 'events', count: '311' }])
})

test('running out says what brings credits back', () => {
  const empty = { included: 250, used: 250, extra: 0, left: 0, resetsAt: '2027-01-14T09:00:00Z', recent: [] }
  const view = creditView(empty)
  assert.equal(view.summary, 'No credits left. AI works again when you buy more, or when your plan credits reset on Jan 14.')
  assert.deepEqual([view.plan.status, view.plan.alert], ['All used', true])
  assert.equal(creditView({ ...empty, extra: 100, left: 100 }).plan.alert, false)
})

test('free and trial credits have no monthly row', () => {
  const view = creditView({ included: 0, used: 0, extra: 25, left: 25, resetsAt: null, recent: [] })
  assert.deepEqual([view.plan, view.extra.name, view.extra.count, view.summary], [null, 'Credits', '25', '25 credits left to use.'])
  const empty = creditView({ included: 0, used: 0, extra: 0, left: 0, resetsAt: null, recent: [] })
  assert.deepEqual([empty.extra.alert, empty.summary], [true, 'No credits left. AI works again when you buy more.'])
})

test('no balance is shown before the database has credits, or to someone outside the organization', async (t) => {
  const errors = silence(t)
  world({ balance: MISSING })
  assert.equal(await getAiCredits('org-1'), null)
  assert.equal(errors.mock.callCount(), 0)
  world({ balance: { data: null, error: null } })
  assert.equal(await getAiCredits('org-1'), null)
})

test('buying a pack charges the live price and saves the order', async () => {
  const { db, sessions, buy } = world()
  assert.deepEqual(await buy({ cents: 1, amountCents: 1 }), { url: 'https://checkout.stripe.test/1' })
  const { input } = sessions[0]
  assert.equal(input.line_items[0].price_data.unit_amount, 2500)
  assert.equal(input.line_items[0].price_data.product_data.name, '2,500 AI credits')
  assert.deepEqual(input.metadata, { kind: 'ai_credits', credits: '2500', userId: 'u-1', organizationId: 'org-1' })
  assert.equal(input.success_url, 'https://geiger.test/org/org-1/credits?session_id={CHECKOUT_SESSION_ID}')
  assert.equal(input.cancel_url, 'https://geiger.test/org/org-1/credits')

  const [payment, purchase] = [db.tables.payments[0], db.tables.purchases[0]]
  assert.deepEqual([payment.stripe_session_id, payment.amount_total, payment.status], ['cs_1', 2500, 'pending'])
  assert.deepEqual([purchase.plan_key, purchase.billing_interval, purchase.metrics, purchase.organization_id], ['ai_credits', 'once', { aiCredits: 2500 }, 'org-1'])
})

test('a purchase started in an app goes back there, and nowhere else', async () => {
  const { sessions, buy } = world()
  await buy({ returnTo: '/events/project/p1?event=e1' })
  await buy({ returnTo: 'https://evil.example' })
  assert.equal(sessions[0].input.success_url, 'https://geiger.test/org/org-1/credits?session_id={CHECKOUT_SESSION_ID}&return=%2Fevents%2Fproject%2Fp1%3Fevent%3De1')
  assert.equal(sessions[0].input.cancel_url, 'https://geiger.test/org/org-1/credits?return=%2Fevents%2Fproject%2Fp1%3Fevent%3De1')
  assert.equal(sessions[1].input.success_url, 'https://geiger.test/org/org-1/credits?session_id={CHECKOUT_SESSION_ID}')
})

test('nothing is sold to the wrong person, at an old price, or without a plan', async (t) => {
  silence(t)
  const refused = async (options, input, error) => {
    const { sessions, buy } = world(options)
    assert.deepEqual(await buy(input), { error })
    assert.equal(sessions.length, 0)
  }
  await refused({ user: null }, {}, 'auth')
  await refused({}, { organizationId: 'org-2' }, 'invalid_org')
  await refused({}, { pricingVersionId: 'v0' }, 'price_changed')
  await refused({}, { credits: 1 }, 'session_failed')
  await refused({}, { credits: '2500' }, 'session_failed')
  await refused({ balance: MISSING }, {}, 'credits_unavailable')
  await refused({ balance: { data: { ...BALANCE, active: false }, error: null } }, {}, 'no_plan')
  await refused({ fail: new Set(['purchases.insert']) }, {}, 'session_failed')
})

test('the webhook adds the pack once, however often Stripe sends it', async () => {
  const { db, sessions, buy, webhook } = world()
  await buy()
  assert.equal(await webhook(sessions[0]), 200)
  assert.equal(await webhook(sessions[0]), 200)
  assert.deepEqual(db.tables.packs, [{ p_org: 'org-1', p_credits: 2500, p_payment_ref: 'cs_1', p_user: 'u-1' }])
  assert.deepEqual([db.tables.payments[0].status, db.tables.purchases[0].status], ['paid', 'completed'])
  assert.deepEqual(db.tables.organizations[0].metadata, {})
})

test('the webhook asks Stripe to try again until the pack is in', async (t) => {
  silence(t)
  const { db, sessions, buy, webhook } = world({ fail: new Set(['ai_add_topup']) })
  await buy()
  assert.equal(await webhook(sessions[0]), 500)
  db.fail.clear()
  assert.equal(await webhook(sessions[0]), 200)
  assert.equal(db.tables.packs.length, 1)
})

test("the webhook retries a pack it has no order for, and leaves other products' payments alone", async (t) => {
  silence(t)
  const { webhook } = world()
  assert.equal(await webhook({ id: 'cs_9', input: { metadata: { kind: 'ai_credits' } } }), 500)
  assert.equal(await webhook({ id: 'cs_9', input: { metadata: { planId: 'plus' } } }), 500)
  assert.equal(await webhook({ id: 'cs_9', input: { metadata: { orderId: 'ticket-1' } } }), 200)
})
