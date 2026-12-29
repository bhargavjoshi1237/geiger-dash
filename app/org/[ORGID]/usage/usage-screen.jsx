import Link from 'next/link'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { Button, ScreenHeader, SectionCard, cn } from '@geiger/ui'
import { CreditRows } from '@/components/billing/credit-rows'
import { MeterRow } from '@/components/billing/meter-row'
import { FallbackProductIcon, PRODUCT_ICONS } from '@/lib/pricing/product-icons'

const nf = new Intl.NumberFormat('en-US')
const usd = (amount) => `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`

const ROW = 'flex min-h-14 items-center justify-between gap-6 py-2.5'
const LINK = 'text-sm font-medium text-muted-foreground transition-colors hover:text-foreground'

// What the row says next to the count, and whether it needs attention.
function limitStatus(used, limit) {
  if (limit == null) return { text: 'Unlimited' }
  if (used == null) return { text: `${nf.format(limit)} included` }
  if (used > limit) return { text: `${nf.format(used - limit)} over the limit`, alert: true }
  if (used === limit) return { text: 'Limit reached', alert: true }
  return { text: `${nf.format(limit - used)} left` }
}

function LimitRow({ name, extra, used, limit }) {
  const status = limitStatus(used, limit)
  const percent = limit == null || used == null ? null : limit ? Math.min(100, (used / limit) * 100) : used ? 100 : 0
  const count = used == null ? "Couldn't load" : limit == null ? nf.format(used) : `${nf.format(used)} of ${nf.format(limit)}`
  return <MeterRow name={name} note={extra} percent={percent} count={count} status={status.text} alert={status.alert} />
}

function CapacityTable({ rows }) {
  return (
    <table className="w-full table-fixed text-sm">
      <thead>
        <tr className="border-b border-border text-xs text-muted-foreground">
          <th scope="col" className="py-3 pr-3 text-left font-medium">Resource</th>
          <th scope="col" className="py-3 text-right font-medium">In your plan</th>
          <th scope="col" className="py-3 pl-3 text-right font-medium">More, per month</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map((row) => (
          <tr key={row.name} className="h-12">
            <th scope="row" className="pr-3 text-left font-medium text-foreground">{row.name}</th>
            <td className="text-right tabular-nums text-foreground">{row.included}</td>
            <td className="pl-3 text-right tabular-nums text-muted-foreground">{row.extra}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function ProductRow({ product }) {
  const Icon = PRODUCT_ICONS[product.id] || FallbackProductIcon
  const body = (
    <>
      <span className="flex min-w-0 items-center gap-3">
        <Icon className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-foreground">{product.name}</span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">{product.detail}</span>
        </span>
      </span>
      {product.owned ? (
        product.href ? (
          <span className="flex shrink-0 items-center gap-1 text-sm text-foreground">
            Open
            <ArrowUpRight className="size-3.5 text-muted-foreground transition-colors group-hover:text-foreground" />
          </span>
        ) : (
          <span className="shrink-0 text-sm text-muted-foreground">Included</span>
        )
      ) : (
        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{usd(product.price)} a month</span>
      )}
    </>
  )

  if (!product.owned || !product.href) return <li className={ROW}>{body}</li>
  return (
    <li>
      {/* Plain anchor: each app is its own deployment behind a rewrite. */}
      <a
        href={product.href}
        className={cn(ROW, 'group -mx-3 rounded-md px-3 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring')}
      >
        {body}
      </a>
    </li>
  )
}

function ProductGroup({ title, products }) {
  if (!products.length) return null
  return (
    <div className="mt-6 first:mt-0">
      <h4 className="border-b border-border py-3 text-xs font-medium text-muted-foreground">{title}</h4>
      <ul className="divide-y divide-border">
        {products.map((product) => (
          <ProductRow key={product.id} product={product} />
        ))}
      </ul>
    </div>
  )
}

// What each app used lately, under the balance.
function RecentCredits({ apps }) {
  return (
    <div className="mt-6">
      <h4 className="border-b border-border py-3 text-xs font-medium text-muted-foreground">Used in the last 30 days</h4>
      {apps.length ? (
        <ul className="divide-y divide-border">
          {apps.map((app) => (
            <li key={app.name} className="flex h-12 items-center justify-between gap-6 text-sm">
              <span className="truncate font-medium text-foreground">{app.name}</span>
              <span className="shrink-0 tabular-nums text-foreground">{app.count}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-4 text-sm text-muted-foreground">No app has used any credits.</p>
      )}
    </div>
  )
}

// `credits` is the measured AI balance, or null when it can't be read; then AI credits stay in the Capacity table, unmeasured like the rest.
export function UsageScreen({ organizationName, plan, used, limits, included, rates, products, credits }) {
  const amount = (value, unit = '') => (!Number.isFinite(value) ? 'Unlimited' : value > 0 ? `${nf.format(value)}${unit}` : 'None')
  const capacity = [
    { name: 'Storage', included: amount(included.storage, ' GB'), extra: `${usd(rates.storage)} per GB` },
    { name: 'Bandwidth', included: amount(included.bandwidth, ' GB'), extra: `${usd(rates.bandwidth)} per GB` },
    { name: 'CDN delivery', included: amount(included.edgeData, ' GB'), extra: `${usd(rates.edgeData)} per GB` },
    ...(credits ? [] : [{ name: 'AI credits', included: amount(included.aiCredits), extra: `${usd(rates.aiPer1000)} per 1,000` }]),
    { name: 'Emails', included: amount(included.emails), extra: `${usd(rates.emailPer1000)} per 1,000` },
  ]

  return (
    <>
      <ScreenHeader
        title="Usage"
        description={plan ? `${organizationName} · ${plan.label}` : organizationName}
        actions={
          <Button asChild variant={plan ? 'outline' : 'default'}>
            <Link href="/pricing">
              {plan ? 'Change plan' : 'Choose a plan'}
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        }
      />

      {plan ? (
        <>
          <SectionCard bare bodyPadding={false} title="Limits" className="mt-10">
            <ul className="divide-y divide-border">
              <LimitRow name="Projects" extra={`${usd(rates.project)} a month for each extra`} used={used.projects} limit={limits.projects} />
              <LimitRow name="Members" extra={`${usd(rates.collaborator)} a month for each extra`} used={used.members} limit={limits.members} />
            </ul>
          </SectionCard>

          {credits ? (
            <SectionCard
              bare
              bodyPadding={false}
              title="AI credits"
              description={<span className="text-muted-foreground">{credits.summary}</span>}
              action={<Link href={credits.buyHref} className={LINK}>Buy Credits</Link>}
              className="mt-12"
            >
              <CreditRows view={credits} />
              <RecentCredits apps={credits.recent} />
            </SectionCard>
          ) : null}

          <SectionCard
            bare
            bodyPadding={false}
            title="Capacity"
            description={
              <span className="text-muted-foreground">
                Shared by every app in the organization. We don&apos;t measure how much you&apos;ve used yet.
              </span>
            }
            className="mt-12"
          >
            <CapacityTable rows={capacity} />
          </SectionCard>

          <SectionCard
            bare
            bodyPadding={false}
            title="Products"
            action={<Link href="/pricing" className={LINK}>Add products</Link>}
            className="mt-12"
          >
            <ProductGroup title="In your plan" products={products.filter((product) => product.owned)} />
            <ProductGroup title="Not in your plan" products={products.filter((product) => !product.owned)} />
          </SectionCard>
        </>
      ) : (
        <div className="py-16 text-center">
          <h2 className="text-base font-semibold text-foreground">No active plan</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            Choose a plan to add products. Your limits and what you&apos;ve used will show here.
          </p>
        </div>
      )}
    </>
  )
}
