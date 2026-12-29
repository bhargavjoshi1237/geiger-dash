// Billing data layer — the only place that writes payments/purchases/user_plan.
// Uses the service-role client (bypasses RLS) because writes originate from the
// checkout action, the Stripe webhook, and the success-page finalizer — none of
// which should depend on the end user's RLS context. Pure: returns null/false on
// failure, console.error, never throws.

import { createAdminClient } from '@/utils/supabase/admin'
import { planSnapshot } from '@/lib/pricing/plans'
import { getLivePricing, getPricingForVersion } from '@/lib/pricing/queries'
import { CREDIT_PACK_KEY } from '@/lib/billing/credit_packs'
import { getOrgEntitlements, needsTrialApps } from '@/lib/billing/entitlements'
import { resolveTrialApps } from '@/lib/billing/trial_apps'

const DAY_MS = 24 * 60 * 60 * 1000

function addDaysIso(fromIso, days) {
  return new Date(new Date(fromIso).getTime() + days * DAY_MS).toISOString()
}

// A paid plan's end date: one billing interval.
function periodEndFor(startedAtIso, interval) {
  return addDaysIso(startedAtIso, interval === 'year' ? 365 : 30)
}

// The end date a change was priced for. One paid for after that date starts a full period, so it never buys a plan that has already ended.
function changeEndFor(periodEnd, startedAtIso, interval) {
  return periodEnd && new Date(periodEnd) > new Date(startedAtIso) ? periodEnd : periodEndFor(startedAtIso, interval)
}

function normalizePurchase(row) {
  if (!row) return null
  return {
    id: row.id,
    userId: row.user_id,
    paymentId: row.payment_id,
    organizationId: row.organization_id,
    planKey: row.plan_key,
    billingInterval: row.billing_interval,
    amountTotal: row.amount_total,
    currency: row.currency,
    products: Array.isArray(row.products) ? row.products : [],
    metrics: row.metrics && typeof row.metrics === 'object' ? row.metrics : {},
    // How many AI credits a pack added; null when the order was a plan.
    creditPack: row.plan_key === CREDIT_PACK_KEY ? Number(row.metrics?.aiCredits) || 0 : null,
    status: row.status,
    pricingVersionId: row.pricing_version_id ?? null,
    createdAt: row.created_at,
  }
}

function normalizeUserPlan(row) {
  if (!row) return null
  return {
    userId: row.user_id,
    planKey: row.plan_key,
    billingInterval: row.billing_interval,
    status: row.status,
    products: Array.isArray(row.products) ? row.products : [],
    amountTotal: row.amount_total,
    currency: row.currency,
    currentPurchaseId: row.current_purchase_id,
    trialStartedAt: row.trial_started_at ?? null,
    currentPeriodEnd: row.current_period_end ?? null,
    startedAt: row.started_at,
    updatedAt: row.updated_at,
  }
}

// Called when a Checkout Session is created: records a pending payment + a
// pending purchase keyed by the Stripe session id. Idempotent on session id.
export async function recordPendingCheckout({
  userId,
  sessionId,
  amountCents,
  currency = 'usd',
  planKey,
  billingInterval = 'month',
  products = [],
  metrics = {},
  organizationId = null,
  customerEmail = null,
  pricingVersionId = null,
  // Set when the order changes a live plan, which keeps this end date.
  periodEnd = null,
}) {
  const sb = createAdminClient()
  if (!sb || !sessionId) return null

  try {
    const { data: payment, error: payErr } = await sb
      .from('payments')
      .upsert(
        {
          user_id: userId,
          stripe_session_id: sessionId,
          amount_total: amountCents,
          currency,
          status: 'pending',
          customer_email: customerEmail,
          metadata: { planKey, billingInterval, products, ...(periodEnd ? { periodEnd } : {}) },
        },
        { onConflict: 'stripe_session_id' },
      )
      .select('*')
      .single()
    if (payErr) {
      console.error('[billing.recordPendingCheckout.payment]', payErr.message)
      return null
    }

    // Avoid duplicate purchase rows if the action is retried for one session.
    const { data: existing } = await sb
      .from('purchases')
      .select('id')
      .eq('payment_id', payment.id)
      .maybeSingle()

    if (!existing) {
      const { error: purErr } = await sb.from('purchases').insert({
        user_id: userId,
        payment_id: payment.id,
        organization_id: organizationId,
        plan_key: planKey,
        billing_interval: billingInterval,
        amount_total: amountCents,
        currency,
        products,
        metrics,
        status: 'pending',
        // Only sent once a version exists, so buying on the code defaults keeps working if this deploy lands before its migration.
        ...(pricingVersionId ? { pricing_version_id: pricingVersionId } : {}),
      })
      if (purErr) {
        console.error('[billing.recordPendingCheckout.purchase]', purErr.message)
        return null
      }
    }

    return payment.id
  } catch (e) {
    console.error('[billing.recordPendingCheckout]', e)
    return null
  }
}

// Record the purchased plan on the organization's metadata.subscription bag so
// the org "has" the plan. Returns false when it wasn't saved, so the payment
// stays open for the next retry.
async function applyOrgSubscription(sb, purchase, pricing, periodEnd) {
  try {
    const { data: org, error } = await sb
      .from('organizations')
      .select('metadata')
      .eq('id', purchase.organization_id)
      .maybeSingle()
    if (error) {
      console.error('[billing.applyOrgSubscription.read]', error.message)
      return false
    }
    if (!org) {
      // The organization is gone; retrying can't bring it back.
      console.error('[billing.applyOrgSubscription] organization not found for purchase', purchase.id)
      return true
    }

    const metadata = org.metadata && typeof org.metadata === 'object' ? org.metadata : {}
    const previous = metadata.subscription && typeof metadata.subscription === 'object' ? metadata.subscription : null
    // Already applied by the other finalizer: keep the period it started.
    if (previous?.purchaseId === purchase.id) return true

    const products = Array.isArray(purchase.products) ? purchase.products : []
    const metrics = purchase.metrics && typeof purchase.metrics === 'object' ? purchase.metrics : {}

    const current = getOrgEntitlements(org)
    // If the plan moved to a year while this change was being paid for, it stays on the year.
    const keepsPeriod = Boolean(periodEnd && current.hasPaidPlan && current.periodEnd)
    const billingInterval = keepsPeriod ? current.billingInterval : purchase.billing_interval

    const plan = pricing.getPlan(purchase.plan_key)
    // purchase.amount_total is only what this change cost; future changes need the full plan value as their baseline.
    const { totalCents: fullAmountCents } = pricing.planPrice({
      planId: purchase.plan_key,
      billingInterval,
      selectedProducts: products,
      metrics,
    })

    // Purchases only ever move a live plan up, so a late one worth less than the current plan leaves it alone.
    const monthlyTotal = fullAmountCents / 100 / (billingInterval === 'year' ? pricing.yearlyMultiplier : 1)
    if (current.hasPaidPlan && current.monthlyTotal > monthlyTotal) {
      console.error('[billing.applyOrgSubscription] kept the larger current plan over purchase', purchase.id)
      return true
    }

    const nowIso = new Date().toISOString()
    const next = {
      ...metadata,
      subscription: {
        planKey: purchase.plan_key,
        billingInterval,
        status: 'active',
        isTrial: false,
        products,
        metrics,
        amountTotal: fullAmountCents,
        currency: purchase.currency,
        purchaseId: purchase.id,
        pricingVersionId: pricing.versionId,
        // Credits kept from a larger allowance stay part of what this plan was sold with.
        planSnapshot: { ...planSnapshot(plan), aiAllowance: Math.max(plan.aiAllowance, Number(metrics.aiIncluded) || 0) },
        yearlyMultiplier: pricing.yearlyMultiplier,
        currentPeriodEnd: keepsPeriod
          ? new Date(Math.max(new Date(periodEnd), new Date(current.periodEnd))).toISOString()
          : changeEndFor(periodEnd, nowIso, billingInterval),
        updatedAt: nowIso,
      },
    }

    const { error: upErr } = await sb
      .from('organizations')
      .update({ metadata: next })
      .eq('id', purchase.organization_id)
    if (upErr) {
      console.error('[billing.applyOrgSubscription.write]', upErr.message)
      return false
    }

    await endOrgTrial(sb, previous)
    return true
  } catch (e) {
    console.error('[billing.applyOrgSubscription]', e)
    return false
  }
}

// Updates the trial on the account that started it. Trials saved before startedBy existed are matched on the end
// date both records share. Best-effort: the organization's own record is what unlocks apps.
async function updateTrialAccount(sb, subscription, values) {
  if (!subscription.currentPeriodEnd) return
  let query = sb
    .from('user_plan')
    .update(values)
    .eq('status', 'trialing')
    .eq('current_period_end', subscription.currentPeriodEnd)
  if (subscription.startedBy) query = query.eq('user_id', subscription.startedBy)
  const { error } = await query
  if (error) console.error('[billing.updateTrialAccount]', error.message)
}

// Once an org moves off its trial, the person who started it stops seeing its countdown.
async function endOrgTrial(sb, subscription) {
  if (subscription?.status === 'trialing') await updateTrialAccount(sb, subscription, { status: 'inactive' })
}

// A trial started before apps were picked has none; this fills them in without moving its end date.
async function addTrialApps(sb, { organizationId, metadata, products }) {
  const { error } = await sb
    .from('organizations')
    .update({
      metadata: { ...metadata, subscription: { ...metadata.subscription, products, updatedAt: new Date().toISOString() } },
    })
    .eq('id', organizationId)
  if (error) {
    console.error('[billing.addTrialApps]', error.message)
    return null
  }
  await updateTrialAccount(sb, metadata.subscription, { products })
  return { ok: true }
}

// Start a cardless Basic trial of the picked apps for a user (no Stripe), for the live trial length. One trial
// per user, ever — gated on trial_started_at, which is never cleared — and never over a plan the org already
// has. Returns { ok: true } on success, { error } for an ineligible caller, or null on a hard failure. The
// action layer maps these to UX.
export async function startTrial({ userId, organizationId, apps }) {
  const sb = createAdminClient()
  if (!sb || !userId || !organizationId) return null

  try {
    const pricing = await getLivePricing()
    if (!pricing) return null

    const picked = resolveTrialApps(apps, pricing.getPlan('basic'))
    if (picked.error) return picked
    const { products } = picked

    const { data: org, error: orgErr } = await sb
      .from('organizations')
      .select('metadata')
      .eq('id', organizationId)
      .maybeSingle()
    if (orgErr) {
      console.error('[billing.startTrial.org]', orgErr.message)
      return null
    }
    if (!org) return { error: 'invalid_org' }

    const metadata = org.metadata && typeof org.metadata === 'object' ? org.metadata : {}
    const entitlements = getOrgEntitlements(org)
    if (entitlements.isTrial) {
      if (!needsTrialApps(entitlements)) return { error: 'org_on_trial' }
      return addTrialApps(sb, { organizationId, metadata, products })
    }
    if (entitlements.hasPaidPlan) return { error: 'org_has_plan' }

    // Hiding the offer on /pricing also closes the action behind it.
    if (!pricing.page.showTrial) return { error: 'trial_unavailable' }

    const { data: existing, error: exErr } = await sb
      .from('user_plan')
      .select('trial_started_at, status')
      .eq('user_id', userId)
      .maybeSingle()
    if (exErr) {
      console.error('[billing.startTrial.lookup]', exErr.message)
      return null
    }
    if (existing?.trial_started_at) return { error: 'trial_used' }
    if (existing?.status === 'active' || existing?.status === 'trialing') {
      return { error: 'already_subscribed' }
    }

    const startedAt = new Date().toISOString()
    const currentPeriodEnd = addDaysIso(startedAt, pricing.trialDays)

    // The organization first: it's what unlocks the apps, so a failure here leaves the person's one trial unused.
    const { error: upErr } = await sb
      .from('organizations')
      .update({
        metadata: {
          ...metadata,
          subscription: {
            planKey: 'basic',
            billingInterval: 'month',
            status: 'trialing',
            isTrial: true,
            products,
            metrics: {},
            amountTotal: 0,
            currency: 'usd',
            purchaseId: null,
            startedBy: userId,
            pricingVersionId: pricing.versionId,
            planSnapshot: planSnapshot(pricing.getPlan('basic')),
            currentPeriodEnd,
            updatedAt: startedAt,
          },
        },
      })
      .eq('id', organizationId)
    if (upErr) {
      console.error('[billing.startTrial.org.write]', upErr.message)
      return null
    }

    const { error: planErr } = await sb.from('user_plan').upsert(
      {
        user_id: userId,
        plan_key: 'basic',
        billing_interval: 'month',
        status: 'trialing',
        products,
        amount_total: 0,
        currency: 'usd',
        current_purchase_id: null,
        trial_started_at: startedAt,
        current_period_end: currentPeriodEnd,
        started_at: startedAt,
      },
      { onConflict: 'user_id' },
    )
    if (planErr) {
      console.error('[billing.startTrial.user_plan]', planErr.message)
      // Not recorded as this person's trial, so the organization goes back to how it was.
      const { error: undoErr } = await sb.from('organizations').update({ metadata }).eq('id', organizationId)
      if (undoErr) console.error('[billing.startTrial.undo]', undoErr.message)
      return null
    }

    return { ok: true }
  } catch (e) {
    console.error('[billing.startTrial]', e)
    return null
  }
}

// Put an org on the free plan with the apps it picked. Never replaces a live paid plan; an org on a trial
// moves over and its trial ends, and re-joining just updates the apps. Returns { ok }, { error }, or null on a hard failure.
export async function startBeta({ organizationId, products }) {
  const sb = createAdminClient()
  if (!sb || !organizationId) return null

  try {
    const pricing = await getLivePricing()
    if (!pricing) return null
    if (!pricing.page.showBeta) return { error: 'beta_unavailable' }

    const { data: org, error } = await sb
      .from('organizations')
      .select('metadata')
      .eq('id', organizationId)
      .maybeSingle()
    if (error) {
      console.error('[billing.startBeta.read]', error.message)
      return null
    }
    if (!org) return { error: 'invalid_org' }

    const entitlements = getOrgEntitlements(org)
    if (entitlements.hasPaidPlan) return { error: 'already_subscribed' }

    const metadata = org.metadata && typeof org.metadata === 'object' ? org.metadata : {}
    const next = {
      ...metadata,
      subscription: {
        planKey: 'beta',
        billingInterval: 'month',
        status: 'active',
        isTrial: false,
        products,
        metrics: {},
        amountTotal: 0,
        currency: 'usd',
        purchaseId: null,
        pricingVersionId: pricing.versionId,
        planSnapshot: planSnapshot(pricing.betaPlan),
        currentPeriodEnd: null,
        updatedAt: new Date().toISOString(),
      },
    }

    const { error: upErr } = await sb.from('organizations').update({ metadata: next }).eq('id', organizationId)
    if (upErr) {
      console.error('[billing.startBeta.write]', upErr.message)
      return null
    }
    await endOrgTrial(sb, metadata.subscription)
    return { ok: true }
  } catch (e) {
    console.error('[billing.startBeta]', e)
    return null
  }
}

// Puts a bought plan on the account and the organization. Returns false when it wasn't saved.
async function applyPlan(sb, purchase, periodEnd) {
  // Priced by the version the buyer saw, even if pricing changed while they were at Stripe.
  const pricing = await getPricingForVersion(purchase.pricing_version_id)
  if (!pricing) return false
  if (!(await applyUserPlan(sb, purchase, pricing, periodEnd))) return false
  // The plan lives in the org's metadata.subscription; the plan table is per project, so a row there would be orphaned.
  return !purchase.organization_id || applyOrgSubscription(sb, purchase, pricing, periodEnd)
}

// Adds a bought credit pack to the organization. The database keeps one per payment reference, so repeating this never adds it twice.
async function applyCreditPack(sb, purchase, sessionId) {
  const { data, error } = await sb.rpc('ai_add_topup', {
    p_org: purchase.organization_id,
    p_credits: purchase.metrics?.aiCredits,
    p_payment_ref: sessionId,
    p_user: purchase.user_id,
  })
  if (error || data !== true) {
    console.error('[billing.applyCreditPack]', error?.message || 'the pack was not added', purchase.id)
    return false
  }
  return true
}

// Finishes a paid order, a plan or a credit pack. The payment closes last, so whatever fails is done again on the next call. Returns 'done', 'failed', or 'unknown' for a session Dash never recorded.
export async function completeCheckout({
  sessionId,
  paymentIntent = null,
  amountCents = null,
  customerEmail = null,
}) {
  const sb = createAdminClient()
  if (!sb || !sessionId) return 'failed'

  try {
    const { data: payment, error: payErr } = await sb
      .from('payments')
      .select('*')
      .eq('stripe_session_id', sessionId)
      .maybeSingle()
    if (payErr) {
      console.error('[billing.completeCheckout.lookup]', payErr.message)
      return 'failed'
    }
    if (!payment) return 'unknown'

    const { data: purchase, error: purchaseErr } = await sb
      .from('purchases')
      .select('*')
      .eq('payment_id', payment.id)
      .maybeSingle()
    if (purchaseErr) {
      console.error('[billing.completeCheckout.purchase]', purchaseErr.message)
      return 'failed'
    }
    // Already finalized, or refunded since. A paid payment whose purchase is still open is finished below.
    if (payment.status === 'refunded' || (payment.status === 'paid' && purchase?.status !== 'pending')) return 'done'
    if (!purchase) {
      console.error('[billing.completeCheckout] no purchase recorded for payment', payment.id)
      return 'failed'
    }

    const saved =
      purchase.plan_key === CREDIT_PACK_KEY
        ? await applyCreditPack(sb, purchase, sessionId)
        : await applyPlan(sb, purchase, payment.metadata?.periodEnd ?? null)
    if (!saved) return 'failed'

    const { error: completeErr } = await sb.from('purchases').update({ status: 'completed' }).eq('id', purchase.id)
    if (completeErr) {
      console.error('[billing.completeCheckout.complete]', completeErr.message)
      return 'failed'
    }

    const { error: paidErr } = await sb
      .from('payments')
      .update({
        status: 'paid',
        stripe_payment_intent: paymentIntent ?? payment.stripe_payment_intent,
        amount_total: amountCents ?? payment.amount_total,
        customer_email: customerEmail ?? payment.customer_email,
      })
      .eq('id', payment.id)
    if (paidErr) {
      console.error('[billing.completeCheckout.payment]', paidErr.message)
      return 'failed'
    }

    return 'done'
  } catch (e) {
    console.error('[billing.completeCheckout]', e)
    return 'failed'
  }
}

// Keeps a credit pack in step with its payment: a refund takes back its share of the credits, and a dispute takes back all of them until it is won.
// Like completeCheckout, the payment is saved last. Returns 'done', 'failed', or 'unknown' for a payment that didn't buy a pack.
export async function returnCreditPack({ paymentIntent, refundedShare = 0, disputed = null }) {
  const sb = createAdminClient()
  if (!sb) return 'failed'
  if (!paymentIntent) return 'unknown'

  try {
    const { data: payment, error: payErr } = await sb
      .from('payments')
      .select('*')
      .eq('stripe_payment_intent', paymentIntent)
      .maybeSingle()
    if (payErr) {
      console.error('[billing.returnCreditPack.lookup]', payErr.message)
      return 'failed'
    }
    if (!payment) return 'unknown'

    const { data: purchase, error: purchaseErr } = await sb
      .from('purchases')
      .select('*')
      .eq('payment_id', payment.id)
      .maybeSingle()
    if (purchaseErr) {
      console.error('[billing.returnCreditPack.purchase]', purchaseErr.message)
      return 'failed'
    }
    if (purchase?.plan_key !== CREDIT_PACK_KEY) return 'unknown'

    // Both facts are kept on the payment, so winning a dispute never undoes a refund and a late event never lowers one.
    const metadata = {
      ...payment.metadata,
      refundedShare: Math.max(refundedShare, Number(payment.metadata?.refundedShare) || 0),
      disputed: disputed ?? payment.metadata?.disputed === true,
    }
    const { data: returned, error: returnErr } = await sb.rpc('ai_return_topup', {
      p_payment_ref: payment.stripe_session_id,
      p_share: metadata.disputed ? 1 : metadata.refundedShare,
    })
    if (returnErr) {
      console.error('[billing.returnCreditPack.credits]', returnErr.message)
      return 'failed'
    }
    if (returned === null) console.error('[billing.returnCreditPack] no pack to take back for payment', payment.id)

    const refunded = metadata.refundedShare >= 1
    if (refunded) {
      const { error: orderErr } = await sb.from('purchases').update({ status: 'refunded' }).eq('id', purchase.id)
      if (orderErr) {
        console.error('[billing.returnCreditPack.order]', orderErr.message)
        return 'failed'
      }
    }
    const { error: saveErr } = await sb
      .from('payments')
      .update({ metadata, ...(refunded ? { status: 'refunded' } : {}) })
      .eq('id', payment.id)
    if (saveErr) {
      console.error('[billing.returnCreditPack.payment]', saveErr.message)
      return 'failed'
    }

    return 'done'
  } catch (e) {
    console.error('[billing.returnCreditPack]', e)
    return 'failed'
  }
}

// Makes the purchase the buyer's current plan. Returns false when it wasn't saved.
async function applyUserPlan(sb, purchase, pricing, periodEnd) {
  const { data: current, error: readErr } = await sb
    .from('user_plan')
    .select('current_purchase_id')
    .eq('user_id', purchase.user_id)
    .maybeSingle()
  if (readErr) {
    console.error('[billing.applyUserPlan.read]', readErr.message)
    return false
  }
  // Already applied by the other finalizer: keep the period it started.
  if (current?.current_purchase_id === purchase.id) return true

  const startedAt = new Date().toISOString()
  const { error } = await sb.from('user_plan').upsert(
    {
      user_id: purchase.user_id,
      plan_key: purchase.plan_key,
      billing_interval: purchase.billing_interval,
      status: 'active',
      products: purchase.products,
      // The plan's full recurring price, not the (possibly delta) amount this checkout charged.
      amount_total: pricing.planPrice({
        planId: purchase.plan_key,
        billingInterval: purchase.billing_interval,
        selectedProducts: purchase.products,
        metrics: purchase.metrics || {},
      }).totalCents,
      currency: purchase.currency,
      current_purchase_id: purchase.id,
      started_at: startedAt,
      current_period_end: changeEndFor(periodEnd, startedAt, purchase.billing_interval),
    },
    { onConflict: 'user_id' },
  )
  if (error) {
    console.error('[billing.applyUserPlan.write]', error.message)
    return false
  }
  return true
}

export async function getUserPlan(userId) {
  const sb = createAdminClient()
  if (!sb || !userId) return null
  try {
    const { data, error } = await sb
      .from('user_plan')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle()
    if (error) {
      console.error('[billing.getUserPlan]', error.message)
      return null
    }
    return normalizeUserPlan(data)
  } catch (e) {
    console.error('[billing.getUserPlan]', e)
    return null
  }
}

export async function listPurchases(userId) {
  const sb = createAdminClient()
  if (!sb || !userId) return []
  try {
    const { data, error } = await sb
      .from('purchases')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
    if (error) {
      console.error('[billing.listPurchases]', error.message)
      return []
    }
    return (data || []).map(normalizePurchase)
  } catch (e) {
    console.error('[billing.listPurchases]', e)
    return []
  }
}
