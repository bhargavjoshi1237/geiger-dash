import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { Header } from '@/components/header'
import Footer from '@geiger/ui/footer'
import { GridBackdrop } from '@/components/grid-backdrop'
import { titleCaseId } from '@/components/billing/product-access'
import { getOrganizationProjects } from '@/lib/org/projects'
import { getOrganizationUsage } from '@/lib/org/usage'
import { creditsPath } from '@/lib/billing/credit_packs'
import { creditView } from '@/lib/billing/credit_view'
import { getAiCredits } from '@/lib/billing/credits'
import { getOrgEntitlements } from '@/lib/billing/entitlements'
import { products as PRODUCT_CATALOG, withoutRetiredApps } from '@/lib/pricing/plans'
import { getPricing } from '@/lib/pricing/queries'
import { AVAILABLE_PRODUCT_APPS, PRODUCT_APPS } from '@/lib/org/product-apps'
import { UsageScreen } from './usage-screen'

export const dynamic = 'force-dynamic'

const APP_HREFS = new Map(AVAILABLE_PRODUCT_APPS.map((app) => [app.id, app.href]))

const UNAVAILABLE_APPS = new Set(PRODUCT_APPS.filter((app) => app.available === false).map((app) => app.id))

const APP_NAMES = new Map(PRODUCT_CATALOG.map((product) => [product.id, product.name]))

const finiteOrNull = (value) => (Number.isFinite(value) ? value : null)

function planLabel({ planName, isTrial, hasPaidPlan, billingInterval }) {
  if (isTrial) return `${planName} trial`
  if (!hasPaidPlan) return `${planName} plan`
  return `${planName} plan, billed ${billingInterval === 'year' ? 'yearly' : 'monthly'}`
}

// Products the organization has, then the ones still on sale; retired apps never show.
function listProducts(pricing, unlockedIds) {
  const unlocked = unlockedIds && withoutRetiredApps(unlockedIds)
  const rates = new Map(pricing.productCategories.map((category) => [category.id, category.rate]))
  return pricing.products
    .map((product) => ({
      id: product.id,
      name: product.name,
      detail: product.detail,
      owned: unlocked == null || unlocked.includes(product.id),
      onSale: !product.comingSoon && !product.retired && !UNAVAILABLE_APPS.has(product.id),
      price: product.price ?? rates.get(product.category) ?? 0,
      href: APP_HREFS.get(product.id) || null,
    }))
    .filter((product) => product.owned || product.onSale)
}

// The measured balance ready to show, or null when there isn't one.
function measuredCredits(balance, organizationId) {
  if (!balance?.active) return null
  const view = creditView(balance)
  return {
    ...view,
    buyHref: creditsPath(organizationId),
    recent: view.recent.map(({ appId, count }) => ({ name: APP_NAMES.get(appId) || titleCaseId(appId), count })),
  }
}

export default async function OrganizationUsagePage({ params }) {
  const { ORGID } = await params
  const [{ organization, error }, used, balance, pricing] = await Promise.all([
    getOrganizationProjects(ORGID),
    getOrganizationUsage(ORGID),
    getAiCredits(ORGID),
    getPricing(),
  ])
  const entitlements = organization ? getOrgEntitlements(organization) : null

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-clip bg-background text-foreground">
      <GridBackdrop variant="subtle" />
      <Header />

      <main className="relative z-10 mx-auto w-full max-w-4xl flex-1 px-4 pb-24 pt-24 sm:px-6 lg:px-8">
        <Link
          href={organization ? `/org/${ORGID}` : '/org'}
          className="mb-6 inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          {organization ? 'Back to organization' : 'All organizations'}
        </Link>

        {organization ? (
          <UsageScreen
            organizationName={organization.name || 'Untitled organization'}
            plan={entitlements.hasSubscription ? { label: planLabel(entitlements) } : null}
            used={used}
            limits={{ projects: finiteOrNull(entitlements.limits.projects), members: finiteOrNull(entitlements.limits.seats) }}
            included={entitlements.currentMetrics || {}}
            rates={pricing.usageRates}
            products={listProducts(pricing, entitlements.unlockedProducts)}
            credits={measuredCredits(balance, ORGID)}
          />
        ) : (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error || 'Organization not found.'}
          </p>
        )}
      </main>
      <Footer />
    </div>
  )
}
