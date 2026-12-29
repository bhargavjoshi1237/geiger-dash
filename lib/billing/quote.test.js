import test from 'node:test'
import assert from 'node:assert/strict'
import { getOrgEntitlements } from './entitlements.js'
import { quoteCheckout } from './quote.js'
import { createPricing, planSnapshot } from '../pricing/plans.js'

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

test('AI credits and emails can be used in a day, so they are charged in full', () => {
  const org = owner({ left: 3 * DAY + HOUR })
  const credits = quote(org, { metrics: { aiCredits: basic.aiAllowance + 1000 } })
  assert.deepEqual([credits.dueCents, credits.usageInFull], [1000, true])
  const both = quote(org, { metrics: { aiCredits: basic.aiAllowance + 1000, projects: 3 } })
  assert.equal(both.dueCents, 1100)
  assert.equal(quote(org, { metrics: { projects: 3 } }).usageInFull, false)
})

test('credits already owned are not charged again', () => {
  const org = owner({ left: 15 * DAY + HOUR, metrics: { aiCredits: basic.aiAllowance + 1000 } })
  const change = quote(org, { metrics: { aiCredits: basic.aiAllowance + 1000, projects: 3 } })
  assert.deepEqual([change.dueCents, change.usageInFull], [500, false])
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
  const credits = quote(org, { metrics: { aiCredits: basic.aiAllowance + 1000 } })
  assert.deepEqual([credits.dueCents, credits.usageInFull], [2000, false])
})

test('nothing new costs nothing', () => {
  const same = quote(owner({ left: 15 * DAY }))
  assert.deepEqual([same.kind, same.dueCents], ['none', 0])
})

test('a plan saved without an end date pays the difference and gets one', () => {
  const org = getOrgEntitlements({ metadata: { subscription: { planKey: 'basic', status: 'active', products: ['flow'], metrics: included, amountTotal: 2900 } } })
  assert.equal(org.periodEnd, null)
  const change = quote(org, { metrics: { projects: 3 } })
  assert.deepEqual([change.kind, change.dueCents, change.periodEnd], ['new', 1000, null])
})
