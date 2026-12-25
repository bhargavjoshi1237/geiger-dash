import test from 'node:test'
import assert from 'node:assert/strict'
import { canAddProject, getOrgEntitlements } from './entitlements.js'
import { cleanMetrics } from '../pricing/plans.js'

const later = () => new Date(Date.now() + 10 * 86400000).toISOString()
const org = (subscription) => ({ metadata: { subscription } })
const basic = (metrics) => org({ planKey: 'basic', status: 'active', products: ['flow'], metrics, currentPeriodEnd: later() })

test('extra projects and people that were bought raise the limits', () => {
  const entitlements = getOrgEntitlements(basic({ projects: 4, seats: 9 }))
  assert.equal(entitlements.limits.projects, 4)
  assert.equal(entitlements.limits.seats, 9)
  assert.equal(canAddProject(entitlements, 3), true)
  assert.equal(canAddProject(entitlements, 4), false)
})

test("the plan's own allowance is the minimum", () => {
  assert.equal(getOrgEntitlements(basic({})).limits.projects, 1)
  assert.equal(getOrgEntitlements(basic({ projects: 0 })).limits.projects, 1)
  assert.equal(getOrgEntitlements(basic({ projects: 'lots' })).limits.projects, 1)
})

test('only a purchase counts as a paid plan', () => {
  assert.equal(getOrgEntitlements(basic({})).hasPaidPlan, true)
  const trial = getOrgEntitlements(org({ planKey: 'basic', status: 'trialing', products: ['flow'], currentPeriodEnd: later() }))
  assert.deepEqual([trial.hasSubscription, trial.isTrial, trial.hasPaidPlan], [true, true, false])
  const free = getOrgEntitlements(org({ planKey: 'beta', status: 'active', products: ['flow'] }))
  assert.deepEqual([free.hasSubscription, free.isBeta, free.hasPaidPlan], [true, true, false])
  assert.equal(getOrgEntitlements(org(null)).hasPaidPlan, false)
})

test('an ended plan has no limits left', () => {
  const ended = getOrgEntitlements(org({ planKey: 'basic', status: 'active', metrics: { projects: 9 }, currentPeriodEnd: '2020-01-01T00:00:00Z' }))
  assert.equal(ended.hasSubscription, false)
  assert.equal(ended.limits.projects, 0)
})

test('amounts from a buyer are whole numbers of known things', () => {
  assert.deepEqual(cleanMetrics({ projects: '3', seats: 5.9, storage: -1, emails: 'x', bandwidth: null, other: 7 }), { projects: 3, seats: 5 })
  assert.deepEqual(cleanMetrics(null), {})
})
