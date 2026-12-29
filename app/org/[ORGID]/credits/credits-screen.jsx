import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Button, ScreenHeader, SectionCard } from '@geiger/ui'
import { CreditRows } from '@/components/billing/credit-rows'
import { BuyCredits } from './buy-credits'

const nf = new Intl.NumberFormat('en-US')

// What happened to the pack someone just paid for.
function OrderNotice({ order }) {
  const amount = order.credits ? `${nf.format(order.credits)} credits` : 'credits'
  const text = {
    added: `Payment received. ${order.credits ? nf.format(order.credits) : 'Your'} credits were added.`,
    confirming: `Your payment is still being confirmed. The ${amount} will be added once it clears.`,
    delayed: `Your payment went through, but the ${amount} aren't here yet. We keep trying to add them, so refresh this page in a few minutes.`,
    unknown: "We couldn't load your order. If you paid, the credits will be added on their own within a few minutes.",
  }[order.status]

  return (
    <p role="status" className="mt-6 rounded-lg border border-border bg-surface-subtle px-4 py-3 text-sm text-foreground">
      {text}
      {order.status === 'delayed' || order.status === 'unknown' ? (
        <>
          {' '}
          If they don&apos;t arrive,{' '}
          <Link href="/contact/support" className="font-medium underline underline-offset-[3px]">
            contact support
          </Link>
          .
        </>
      ) : null}
    </p>
  )
}

function Message({ title, children, action }) {
  return (
    <div className="py-16 text-center">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{children}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

// `state` is "ready", "no-plan", or "unavailable" when the balance can't be read; packs are only offered when it's ready.
export function CreditsScreen({ organizationId, organizationName, order, state, view, packs, pricingVersionId, returnTo }) {
  return (
    <>
      <ScreenHeader title="AI credits" description={organizationName} />
      {order ? <OrderNotice order={order} /> : null}

      {state === 'unavailable' ? (
        <Message title="Credits aren't available right now">
          We couldn&apos;t read this organization&apos;s AI credits, so nothing can be bought. Try again later.
        </Message>
      ) : null}

      {state === 'no-plan' ? (
        <Message
          title="No active plan"
          action={
            <Button asChild>
              <Link href={`/pricing?org=${organizationId}`}>
                Choose a Plan
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          }
        >
          AI credits need an active plan. Any credits you&apos;ve bought are kept, and can be used again once you have one.
        </Message>
      ) : null}

      {state === 'ready' ? (
        <>
          <SectionCard
            bare
            bodyPadding={false}
            title="Balance"
            description={<span className="text-muted-foreground">{view.summary}</span>}
            className="mt-10"
          >
            <CreditRows view={view} />
          </SectionCard>

          {packs.length ? (
            <SectionCard
              bare
              bodyPadding={false}
              title="Buy credits"
              description={
                <span className="text-muted-foreground">
                  Paid once. Your plan and its end date stay the same, and credits you haven&apos;t used don&apos;t expire.
                </span>
              }
              className="mt-12"
            >
              <BuyCredits organizationId={organizationId} packs={packs} pricingVersionId={pricingVersionId} returnTo={returnTo} />
            </SectionCard>
          ) : null}
        </>
      ) : null}
    </>
  )
}
