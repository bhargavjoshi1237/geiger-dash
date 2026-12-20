import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatMoney, ticketBreakdown } from "@/lib/resources/fee-math";
import { CALCULATOR_HUB_HREF, FEES_CHECKED, GEIGER, STRIPE_US, defaultPlan, findFeePlatform } from "@/lib/resources/ticket-fees";
import { listPlans } from "@/lib/pricing/price-facts";

const SITE_URL = "https://geiger.studio";
const SAMPLE_PRICE = 25;
const STRIPE_RATE = `${STRIPE_US.percent}% + ${Math.round(STRIPE_US.fixed * 100)}¢`;

// Platforms compared on every page: Eventbrite as the baseline, plus the page's own competitor when we have its fees.
function comparedPlatforms(slug) {
  const own = findFeePlatform(String(slug).replace(/-alternative$/, ""));
  const ids = own && own.id !== "eventbrite" ? ["eventbrite", own.id] : ["eventbrite", "ticket-tailor"];
  return ids.map(findFeePlatform).filter(Boolean);
}

// Rows for one $25 ticket with every fee absorbed, so "you keep" compares like for like.
function sampleRows(slug) {
  const rows = [{ name: GEIGER.name, plan: GEIGER.plan, isGeiger: true }, ...comparedPlatforms(slug).map((platform) => ({ name: platform.name, plan: defaultPlan(platform) }))];
  return rows.map((row) => ({ ...row, ticket: ticketBreakdown(row.plan, SAMPLE_PRICE) }));
}

// The quotable answer to "how much does it cost", built only from the live pricing version.
function costSentence(prices) {
  const range = prices.toMonthly && prices.toMonthly !== prices.fromMonthly ? ` (${listPlans(prices)})` : "";
  const trial = prices.trialDays ? ` ${prices.plans[0]?.name ?? "Basic"} has a ${prices.trialDays}-day free trial with no card needed.` : "";
  return `Geiger Events costs from $${prices.fromMonthly} a month${range}. It adds no platform fee to tickets: ticket money is charged on your own Stripe account, and the only per-ticket cost is Stripe's processing fee, ${STRIPE_RATE} for a standard US card.${trial}`;
}

function jsonLd(prices, keep) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_URL}/events#app`,
        name: "Geiger Events",
        applicationCategory: "BusinessApplication",
        applicationSubCategory: "Event ticketing software",
        operatingSystem: "Web",
        url: `${SITE_URL}/events`,
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: "USD",
          lowPrice: String(prices.freePlan ? 0 : prices.fromMonthly),
          highPrice: String(prices.toMonthly),
          offerCount: prices.plans.length + (prices.freePlan ? 1 : 0),
          url: `${SITE_URL}/pricing`,
          description: `${listPlans(prices)}. No platform fee on ticket sales; Stripe's processing fee applies.`,
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          { question: "How much does Geiger Events cost?", answer: costSentence(prices) },
          {
            question: "Does Geiger Events charge a fee per ticket?",
            answer: `No. Geiger adds no fee per ticket. On a ${formatMoney(SAMPLE_PRICE)} ticket Stripe's processing fee is ${formatMoney(keep.processing)}, so you keep ${formatMoney(keep.organiserGets)}.`,
          },
        ].map(({ question, answer }) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })),
      },
    ],
  };
}

// "What Geiger Events costs" on every Events feature and solution page; prices are read live, so a change only needs a reindex.
export function EventsPriceBlock({ prices, slug }) {
  if (!prices?.fromMonthly) return null;
  const rows = sampleRows(slug);
  const geiger = rows[0].ticket;

  return (
    <section className="mt-20 border-t border-border/70 pt-10" aria-labelledby="events-cost">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(prices, geiger)) }} />
      <h2 id="events-cost" className="text-2xl font-semibold tracking-tight">What Geiger Events costs</h2>
      <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground">{costSentence(prices)}</p>

      <div className="mt-8 overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[520px] text-left text-sm">
          <caption className="border-b border-border px-5 py-3 text-left text-sm font-medium text-foreground">
            On a {formatMoney(SAMPLE_PRICE)} ticket, with fees taken from the ticket price
          </caption>
          <thead className="text-muted-foreground">
            <tr className="border-b border-border">
              <th className="px-5 py-3 font-medium">Platform</th>
              <th className="px-5 py-3 text-right font-medium">Platform fee</th>
              <th className="px-5 py-3 text-right font-medium">Card processing</th>
              <th className="px-5 py-3 text-right font-medium">You keep</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name} className={row.isGeiger ? "bg-muted/40" : "border-t border-border/70"}>
                <td className="px-5 py-3 font-medium text-foreground">{row.name}</td>
                <td className="px-5 py-3 text-right tabular-nums">{formatMoney(row.ticket.platformFee)}</td>
                <td className="px-5 py-3 text-right tabular-nums">{row.plan.processing ? formatMoney(row.ticket.processing) : "Included"}</td>
                <td className="px-5 py-3 text-right font-medium tabular-nums text-foreground">{formatMoney(row.ticket.organiserGets)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-xs leading-5 text-muted-foreground">
        US rates in US dollars. Other platforms&apos; fees were checked on {FEES_CHECKED} from their own pricing pages; Geiger also charges its monthly plan.{" "}
        <Link href={CALCULATOR_HUB_HREF} className="font-medium text-foreground underline underline-offset-4">
          Compare your own ticket price
        </Link>
        .
      </p>

      <Link href="/pricing" className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-foreground transition-colors hover:text-muted-foreground">
        See every plan
        <ArrowRight className="size-4" />
      </Link>
    </section>
  );
}
