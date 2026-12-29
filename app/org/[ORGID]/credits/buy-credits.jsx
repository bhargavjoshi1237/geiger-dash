'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, RadioGroup, RadioGroupItem } from '@geiger/ui'
import { StripeLogo } from '@/components/pricing/stripe_logo'
import { buyCreditsAction } from './actions'

const nf = new Intl.NumberFormat('en-US')
const usd = (cents) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'usd', minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100)

const ERRORS = {
  stripe_unconfigured: "Payments aren't set up yet, so checkout is unavailable.",
  price_changed: 'Our pricing was just updated. Check the new price, then continue.',
  invalid_org: "You don't have access to that organization.",
  no_plan: "This organization has no active plan, so it can't buy credits yet.",
  credits_unavailable: "Credits can't be bought right now. Try again later.",
}
const FAILED = "Couldn't start checkout. Please try again."
// These change what the page should show, so it's read again.
const STALE = new Set(['price_changed', 'no_plan', 'credits_unavailable'])

// Picks a pack and opens its Stripe payment.
export function BuyCredits({ organizationId, packs, pricingVersionId, returnTo }) {
  const router = useRouter()
  const [selected, setSelected] = useState(packs[0].credits)
  const [pending, setPending] = useState(false)
  const pack = packs.find((item) => item.credits === selected) || packs[0]

  async function handleSubmit(event) {
    event.preventDefault()
    setPending(true)
    try {
      const result = await buyCreditsAction({ organizationId, credits: pack.credits, pricingVersionId, returnTo })
      if (result?.url) {
        window.location.href = result.url
        return
      }
      if (result?.error === 'auth') {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`)
        return
      }
      toast.error(ERRORS[result?.error] || FAILED)
      if (STALE.has(result?.error)) router.refresh()
    } catch {
      toast.error(FAILED)
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <RadioGroup
        value={String(pack.credits)}
        onValueChange={(value) => setSelected(Number(value))}
        disabled={pending}
        aria-label="Credits to buy"
        className="gap-0 divide-y divide-border border-b border-border"
      >
        {packs.map((item) => (
          <label
            key={item.credits}
            htmlFor={`pack-${item.credits}`}
            className="flex min-h-14 cursor-pointer items-center gap-3 py-2.5 text-sm transition-colors hover:bg-surface-hover"
          >
            <RadioGroupItem id={`pack-${item.credits}`} value={String(item.credits)} />
            <span className="flex-1 font-medium tabular-nums text-foreground">{nf.format(item.credits)} credits</span>
            <span className="tabular-nums text-foreground">{usd(item.cents)}</span>
          </label>
        ))}
      </RadioGroup>

      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          Secure checkout with
          <StripeLogo className="h-4 w-auto text-foreground" />
        </p>
        <Button type="submit" disabled={pending}>
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Starting Checkout…
            </>
          ) : (
            `Buy ${nf.format(pack.credits)} Credits for ${usd(pack.cents)}`
          )}
        </Button>
      </div>
    </form>
  )
}
