import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { LoadingArea } from '@geiger/ui'
import Footer from '@geiger/ui/footer'
import { Header } from '@/components/header'
import { GridBackdrop } from '@/components/grid-backdrop'
import { finishCheckout, getBuyerOrganization, readCheckout } from '@/lib/billing/checkout'
import { CREDIT_PACK_KEY, boughtReturnPath, listCreditPacks } from '@/lib/billing/credit_packs'
import { creditView } from '@/lib/billing/credit_view'
import { getAiCredits } from '@/lib/billing/credits'
import { products as PRODUCT_CATALOG } from '@/lib/pricing/plans'
import { getPricing } from '@/lib/pricing/queries'
import { resolveAppReturn } from '@/lib/product-routes.mjs'
import { createClient } from '@/utils/supabase/server'
import { CreditsScreen } from './credits-screen'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'AI credits' }

const BACK_LINK = 'mb-6 inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground'

const APP_NAMES = new Map(PRODUCT_CATALOG.map((product) => [product.id, product.name]))

// Finishes the pack someone just came back from Stripe with. Null when they didn't, or when the payment isn't a pack for this organization.
async function finishPack(sessionId, organizationId) {
  if (!sessionId) return null
  const session = await readCheckout(sessionId)
  if (!session) return { status: 'unknown' }
  if (session.metadata?.kind !== CREDIT_PACK_KEY || session.metadata.organizationId !== organizationId) return null

  const credits = Number(session.metadata.credits) || 0
  if (session.payment_status !== 'paid') return { status: 'confirming', credits }
  return { status: (await finishCheckout(session)) === 'done' ? 'added' : 'delayed', credits }
}

async function CreditsContent({ organizationId, order, returnTo }) {
  const supabase = await createClient()
  const [organization, balance, pricing] = await Promise.all([
    getBuyerOrganization(supabase, organizationId),
    getAiCredits(organizationId),
    getPricing(),
  ])

  if (!organization) {
    return (
      <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
        This organization doesn&apos;t exist, or you&apos;re not a member of it.
      </p>
    )
  }

  return (
    <CreditsScreen
      organizationId={organization.id}
      organizationName={organization.name || 'Untitled organization'}
      order={order}
      state={!balance ? 'unavailable' : balance.active ? 'ready' : 'no-plan'}
      view={balance?.active ? creditView(balance) : null}
      packs={listCreditPacks(pricing.usageRates)}
      pricingVersionId={pricing.versionId}
      returnTo={returnTo}
    />
  )
}

export default async function OrganizationCreditsPage({ params, searchParams }) {
  const [{ ORGID }, query] = await Promise.all([params, searchParams])
  const back = resolveAppReturn(query.return)
  const order = await finishPack(query.session_id, ORGID)
  if (order?.status === 'added' && back) redirect(boughtReturnPath(back.path))

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-clip bg-background text-foreground">
      <GridBackdrop variant="subtle" />
      <Header />

      <main className="relative z-10 mx-auto w-full max-w-4xl flex-1 px-4 pb-24 pt-24 sm:px-6 lg:px-8">
        {back ? (
          // Plain anchor: each app is its own deployment behind a rewrite.
          <a href={back.path} className={BACK_LINK}>
            <ArrowLeft className="size-4" />
            {APP_NAMES.has(back.appId) ? `Back to Geiger ${APP_NAMES.get(back.appId)}` : 'Back'}
          </a>
        ) : (
          <Link href={`/org/${ORGID}/usage`} className={BACK_LINK}>
            <ArrowLeft className="size-4" />
            Back to usage
          </Link>
        )}

        <Suspense fallback={<LoadingArea size={48} label="Loading AI credits" />}>
          <CreditsContent organizationId={ORGID} order={order} returnTo={back?.path ?? null} />
        </Suspense>
      </main>
      <Footer />
    </div>
  )
}
