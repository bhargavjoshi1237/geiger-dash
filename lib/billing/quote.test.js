import test from 'node:test'
import assert from 'node:assert/strict'
import { getOrgEntitlements } from './entitlements.js'
import { quoteCheckout } from './quote.js'
import { DEFAULT_PRICING, createPricing, planSnapshot } from '../pricing/plans.js'

const pricing = createPricing()
const DAY = 86400000
const HOUR = 3600000
const basic = pricing.getPlan('basic')
const included = { projects: 1, seats: 5, storage: 5, bandwidth: 25, edgeData: 0, aiCredits: basic.aiAllowance, emails: 0 }

// An org on Basic with `left` milliseconds to go, that bought `metrics` on top.
function owner({ left, interval = 'month', metrics = {}, planId = 'basic' }) {
  const owned = { ...included, ...metrics }
  const products = ['flow']
  const { totalCents } = pricing.planPrice({ planId, billingInterval: interval, selectedProducts: products, metrics: owned })
  return getOrgEntitlements({
    metadata: {
      subscription: {
        planKey: planId,
        billingInterval: interval,
        status: 'active',
        products,
        metrics: owned,
        amountTotal: totalCents,
        yearlyMultiplier: pricing.yearlyMultiplier,
        planSnapshot: planSnapshot(pricing.getPlan(planId)),
        currentPeriodEnd: new Date(Date.now() + left).toISOString(),
      },
    },
  })
}
const quote = (entitlements, { metrics = {}, isYearly = false, planId = 'basic' } = {}) =>
  quoteCheckout(pricing, { entitlements, planId, selectedProducts: ['flow'], metrics: { ...included, ...metrics }, isYearly })

test('a first purchase pays the full price and starts a new period', () => {
  const first = quote(null)
  assert.deepEqual([first.kind, first.dueCents, first.interval, first.periodEnd], ['new', 2900, 'month', null])
  assert.equal(quote(null, { isYearly: true }).dueCents, 29000)
})

test('an extra pays for the days left and keeps the end date', () => {
  const org = owner({ left: 15 * DAY + HOUR })
  const change = quote(org, { metrics: { projects: 3 } })
  assert.deepEqual([change.kind, change.daysLeft, change.dueCents], ['extend', 15, 500])
  assert.equal(change.periodEnd, org.periodEnd)
})

test('a small change is charged the smallest amount a card can pay', () => {
  assert.equal(quote(owner({ left: 2 * DAY + HOUR }), { metrics: { seats: 6 } }).dueCents, 50)
})

test('emails can be used in a day, so they are charged in full', () => {
  const org = owner({ left: 3 * DAY + HOUR })
  const emails = quote(org, { metrics: { emails: 10000 } })
  assert.deepEqual([emails.dueCents, emails.usageInFull], [350, true])
  const both = quote(org, { metrics: { emails: 10000, projects: 3 } })
  assert.equal(both.dueCents, 450)
  assert.equal(quote(org, { metrics: { projects: 3 } }).usageInFull, false)
  const year = quote(owner({ left: 73 * DAY + HOUR, interval: 'year' }), { metrics: { emails: 10000 } })
  assert.deepEqual([year.dueCents, year.usageInFull], [700, false])
})

test('AI credits a bigger plan adds are paid for at least a month, like emails', () => {
  const plus = { planId: 'plus', metrics: { projects: 3, seats: 12, storage: 50, bandwidth: 250 } }
  // Plus costs 50 a month more, and 7.50 of that is its 750 extra credits.
  const late = quote(owner({ left: 3 * DAY + HOUR }), plus)
  assert.deepEqual([late.dueCents, late.usageInFull], [Math.round(4250 / 10 + 750), true])
  const both = quote(owner({ left: 3 * DAY + HOUR }), { ...plus, metrics: { ...plus.metrics, emails: 10000 } })
  assert.equal(both.dueCents, Math.round(4250 / 10 + 750 + 350))
  const year = quote(owner({ left: 73 * DAY + HOUR, interval: 'year' }), plus)
  assert.deepEqual([year.dueCents, year.usageInFull], [10000, false])
  assert.deepEqual([quote(owner({ left: 30 * DAY + HOUR }), plus).dueCents, quote(owner({ left: 30 * DAY + HOUR }), plus).usageInFull], [5000, false])
})

test('added credits never cost more than the change itself', () => {
  const cheap = createPricing({ ...DEFAULT_PRICING, plans: DEFAULT_PRICING.plans.map((plan) => (plan.id === 'plus' ? { ...plan, price: 31 } : plan)) })
  const change = quoteCheckout(cheap, {
    entitlements: owner({ left: 3 * DAY + HOUR }), planId: 'plus', selectedProducts: ['flow'], metrics: { ...included, projects: 3, seats: 12, storage: 50, bandwidth: 250 },
  })
  assert.deepEqual([change.dueCents, change.usageInFull], [200, true])
})

test('a plan is sold with its own AI credits, whatever amount is asked for', () => {
  for (const aiCredits of [0, 5250, undefined]) {
    const first = quote(null, { metrics: { aiCredits } })
    assert.deepEqual([first.dueCents, first.metrics.aiCredits], [2900, 250])
    const change = quote(owner({ left: 15 * DAY + HOUR }), { metrics: { aiCredits, projects: 3 } })
    assert.deepEqual([change.dueCents, change.metrics.aiCredits], [500, 250])
  }
  assert.equal(quote(owner({ left: 15 * DAY + HOUR }), { metrics: { aiCredits: 5250 } }).kind, 'none')
})

test('credits bought inside a plan are kept, and a change neither charges for them again nor drops them', () => {
  const org = owner({ left: 15 * DAY + HOUR, metrics: { aiCredits: 1250 } })
  assert.deepEqual([org.monthlyTotal, org.extraCredits], [39, 1000])
  for (const aiCredits of [250, 1250, 6250]) {
    const change = quote(org, { metrics: { aiCredits, projects: 3 } })
    assert.deepEqual([change.dueCents, change.usageInFull, change.metrics.aiCredits, change.estimate.total], [500, false, 1250, 49])
  }
  assert.equal(quote(org).kind, 'none')
  const year = quote(org, { isYearly: true })
  assert.deepEqual([year.creditCents, year.dueCents], [1950, 39000 - 1950])
})

test('a bigger plan covers extra credits first, so the monthly amount never drops', () => {
  const org = owner({ left: 15 * DAY + HOUR, metrics: { aiCredits: 1250 } })
  const plus = quote(org, { planId: 'plus', metrics: { projects: 3, seats: 12, storage: 50, bandwidth: 250 } })
  assert.deepEqual([plus.metrics.aiCredits, plus.estimate.aiCost, plus.dueCents], [1250, 2.5, Math.round((79 + 2.5 - 39) * 50)])
  const pro = quote(org, { planId: 'pro', metrics: { projects: 10, seats: 25, storage: 100, bandwidth: 500 } })
  assert.deepEqual([pro.metrics.aiCredits, pro.estimate.aiCost], [2000, 0])
})

// Plans sold while Basic included 50 credits, before and after purchases recorded their limits.
for (const planSnapshot of [undefined, { aiAllowance: 50 }]) {
  test(`credits bought when plans included fewer are still all there (${planSnapshot ? 'recorded' : 'first'} plans)`, () => {
    const legacy = (aiCredits, dollars) =>
      getOrgEntitlements({
        metadata: {
          subscription: {
            planKey: 'basic',
            status: 'active',
            products: ['flow'],
            metrics: { ...included, aiCredits },
            amountTotal: dollars * 100,
            planSnapshot,
            currentPeriodEnd: new Date(Date.now() + 15 * DAY + HOUR).toISOString(),
          },
        },
      })
    const extra = legacy(1050, 39)
    assert.equal(extra.extraCredits, 1000)
    const change = quote(extra, { metrics: { projects: 3 } })
    assert.deepEqual([change.metrics.aiCredits, change.estimate.aiCost, change.dueCents], [1250, 10, 500])
    const plain = quote(legacy(50, 29), { metrics: { projects: 3 } })
    assert.deepEqual([plain.metrics.aiCredits, plain.dueCents], [250, 500])
  })
}

// Live pricing in which each named plan includes fewer credits than it was sold with.
const lowered = (allowances) =>
  createPricing({ ...DEFAULT_PRICING, plans: DEFAULT_PRICING.plans.map((plan) => ({ ...plan, aiAllowance: allowances[plan.id] ?? plan.aiAllowance })) })

test('lowering what a plan includes neither takes credits from its owners nor charges them for the difference', () => {
  const lower = lowered({ basic: 100 })
  const change = (org) => quoteCheckout(lower, { entitlements: org, planId: 'basic', selectedProducts: ['flow'], metrics: { ...included, projects: 3 } })
  const plain = change(owner({ left: 15 * DAY + HOUR }))
  assert.deepEqual([plain.metrics.aiCredits, plain.metrics.aiIncluded, plain.estimate.aiCost, plain.estimate.extraCredits, plain.dueCents], [250, 250, 0, 0, 500])
  const extra = change(owner({ left: 15 * DAY + HOUR, metrics: { aiCredits: 1250 } }))
  assert.deepEqual([extra.metrics.aiCredits, extra.estimate.aiCost, extra.estimate.extraCredits, extra.dueCents], [1250, 10, 1000, 500])
  assert.equal(quoteCheckout(lower, { entitlements: null, planId: 'basic', selectedProducts: [], metrics: included }).metrics.aiCredits, 100)
})

test('moving to a plan that now includes fewer credits keeps the ones the old plan was sold with', () => {
  const org = owner({ left: 15 * DAY + HOUR, planId: 'plus', metrics: { projects: 3, seats: 12, storage: 50, bandwidth: 250, aiCredits: 1000 } })
  const pro = quoteCheckout(lowered({ plus: 500, pro: 800 }), {
    entitlements: org, planId: 'pro', selectedProducts: ['flow'], metrics: { projects: 10, seats: 25, storage: 100, bandwidth: 500, edgeData: 0, emails: 0 },
  })
  assert.deepEqual([pro.metrics.aiCredits, pro.estimate.aiCost, pro.estimate.total, pro.dueCents], [1000, 0, 119, 2000])
})

test('on the last day a change is sold as a new period', () => {
  const change = quote(owner({ left: 5 * HOUR }), { metrics: { projects: 3 } })
  assert.deepEqual([change.kind, change.dueCents, change.periodEnd], ['new', 3900, null])
})

test('moving to yearly pays for the year, less the unused days', () => {
  const org = owner({ left: 15 * DAY + HOUR })
  const same = quote(org, { isYearly: true })
  assert.deepEqual([same.kind, same.creditCents, same.dueCents, same.periodEnd], ['new', 1450, 27550, null])
  assert.equal(quote(org, { isYearly: true, metrics: { seats: 6 } }).dueCents, 28550)
})

test('a yearly plan stays yearly and keeps its end date', () => {
  const org = owner({ left: 73 * DAY + HOUR, interval: 'year' })
  const change = quote(org, { metrics: { projects: 3 }, isYearly: false })
  assert.deepEqual([change.kind, change.interval, change.dueCents], ['extend', 'year', 2000])
  assert.equal(change.periodEnd, org.periodEnd)
})

test('nothing new costs nothing', () => {
  const same = quote(owner({ left: 15 * DAY }))
  assert.deepEqual([same.kind, same.dueCents], ['none', 0])
})

test('a plan saved without an end date pays the difference and gets one', () => {
  const org = getOrgEntitlements({ metadata: { subscription: { planKey: 'basic', status: 'active', products: ['flow'], metrics: { ...included, aiCredits: 50 }, amountTotal: 2900 } } })
  assert.equal(org.periodEnd, null)
  const change = quote(org, { metrics: { projects: 3 } })
  assert.deepEqual([change.kind, change.dueCents, change.periodEnd], ['new', 1000, null])
})
