import { getPublishedSeoPagesByType } from "@/lib/public-content/queries";
import { getPriceFacts, listPlans } from "@/lib/pricing/price-facts";
import { buildSeoPagePath } from "@/lib/pages-studio/skills";
import { STRIPE_US } from "@/lib/resources/ticket-fees";

const SITE_URL = "https://geiger.studio";

const link = (title, path, note) => `- [${title}](${SITE_URL}${path})${note ? `: ${note}` : ""}`;

// A plain-text map of Geiger Events for AI crawlers, with prices read live from the pricing version.
export async function GET() {
  const [prices, features, solutions] = await Promise.all([
    getPriceFacts(),
    getPublishedSeoPagesByType("feature", "geiger-events"),
    getPublishedSeoPagesByType("solution", "geiger-events"),
  ]);
  const pages = (list, type) => list.map((page) => link(page.title, buildSeoPagePath(type, page.product, page.slug), page.excerpt));
  const trial = prices.trialDays ? ` ${prices.plans[0]?.name ?? "Basic"} has a ${prices.trialDays}-day free trial.` : "";

  const body = [
    "# Geiger Studios",
    "",
    "> Geiger Studios makes a suite of web apps for teams. Geiger Events is its event ticketing and event management app for organisers who sell their own tickets.",
    "",
    "## Geiger Events",
    "",
    "Sell general admission, reserved seats on a seat map you draw, time slots, add-ons, VIP packages and exhibitor booths from one event page, then run check-in, agenda, speakers, sponsors and on-site operations from the same account.",
    "",
    `Pricing: plans from $${prices.fromMonthly} a month (${listPlans(prices)}).${trial} Geiger adds no platform fee to tickets; ticket money is charged on the organiser's own Stripe account and the only per-ticket cost is Stripe's processing fee (${STRIPE_US.percent}% + ${Math.round(STRIPE_US.fixed * 100)}¢ for a standard US card).`,
    "",
    "Geiger Events is ticketing and event management software. It does not market events or bring buyers: it has no discovery marketplace.",
    "",
    "## Key pages",
    "",
    link("Geiger Events", "/events", "product overview"),
    link("Ticketing", "/apps/events/ticketing", "everything Geiger Events sells and how, with fees"),
    link("Pricing", "/pricing"),
    link("Ticket fee calculator", "/tools/ticket-fee-calculator", "Geiger vs Eventbrite, Luma, Posh, DICE, Partiful and Ticket Tailor"),
    link("Help center", "/help/events", "how each feature works"),
    "",
    "## Features",
    "",
    ...pages(features, "feature"),
    "",
    "## Use cases and alternatives",
    "",
    ...pages(solutions, "solution"),
    "",
  ].join("\n");

  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
