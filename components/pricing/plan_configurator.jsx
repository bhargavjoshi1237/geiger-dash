"use client";

import { ArrowDown, ArrowRight, Check, Coins, FolderKanban, LayoutGrid, Loader2, Minus, Plus, Users, Wrench } from "lucide-react";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { StripeLogo } from "@/components/pricing/stripe_logo";
import { cn } from "@/lib/utils";
import {
  Button,
  RollingNumber,
  SegmentedTabs,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@geiger/ui";
import { creditsPath } from "@/lib/billing/credit_packs";
import { needsTrialApps } from "@/lib/billing/entitlements";
import { quoteCheckout } from "@/lib/billing/quote";
import { INCLUDED_PRODUCT_IDS, createPricing, metricConfig, products as CATALOG } from "@/lib/pricing/plans";
// The catalog is icon-free so the server can import it; icons live beside it.
import { PRODUCT_ICONS, FallbackProductIcon } from "@/lib/pricing/product-icons";
import { AVAILABLE_PRODUCT_APPS } from "@/lib/org/product-apps";
import { createCheckoutAction } from "@/app/pricing/actions";
import { TrialDialog } from "@/components/pricing/trial_dialog";
import { trackCheckoutStarted } from "@/lib/analytics/funnel";

// Main apps and tools are the app allowance categories; Notes comes with every plan, so it isn't picked.
const APP_GROUPS = [
  { id: "core", name: "Main apps", extra: ["extra main app", "extra main apps"] },
  { id: "addon", name: "Tools", extra: ["extra tool", "extra tools"] },
];
const EXTRA_CATEGORIES = ["security", "domains", "email"];
const inGroup = (group) => (p) => p.category === group.id && !p.retired;
const APP_IDS = new Set(CATALOG.filter((p) => APP_GROUPS.some((g) => inGroup(g)(p))).map((p) => p.id));
const EXTRA_IDS = new Set(CATALOG.filter((p) => EXTRA_CATEGORIES.includes(p.category)).map((p) => p.id));
const AVAILABLE_APP_IDS = new Set(AVAILABLE_PRODUCT_APPS.map((app) => app.id));
const METRIC_MAX = Object.fromEntries(metricConfig.map((m) => [m.id, m.max]));
const METRIC_STEP = Object.fromEntries(metricConfig.map((m) => [m.id, m.step]));

const TEAM = [
  { id: "projects", label: "Active projects", allowance: "projectAllowance", rate: "project", cost: "projectCost" },
  { id: "seats", label: "People", allowance: "seatAllowance", rate: "collaborator", cost: "seatCost" },
];

// Light/Medium/Heavy add a fixed amount on top of what the plan (or the org) already has; pricing.usageSteps holds the Medium and Heavy amounts.
const USAGE_LEVELS = ["Light", "Medium", "Heavy"];
const USAGE_ROWS = [
  { id: "storage", label: "Storage", allowance: "storageAllowance", cost: "storageCost" },
  { id: "emails", label: "Emails", allowance: "emailAllowance", cost: "emailCost" },
  { id: "edgeData", label: "CDN delivery", allowance: null, cost: "edgeDataCost" },
];
const LIGHT_USAGE = { storage: 0, emails: 0, edgeData: 0 };

// Starter selection when the org has no purchased plan yet.
const STARTER_PLAN_ID = "plus";
const STARTER_APPS = ["flow", "campaign", "forms", "grey"];

// A new buyer opens on the starter plan with nothing extra and an org on a trial on what it's trying; an org that bought a plan opens on what it already owns, so those selections act as floors.
function configForEntitlements(entitlements, plans) {
  if (!entitlements?.hasPaidPlan) {
    const trialPlan = entitlements?.isTrial ? plans.find((p) => p.id === entitlements.planKey) : null;
    const starter = trialPlan || plans.find((p) => p.id === STARTER_PLAN_ID);
    return {
      planId: starter.id,
      apps: appsForPlan(starter, trialPlan ? entitlements.unlockedProducts : STARTER_APPS, []),
      extras: [],
      projects: starter.projectAllowance,
      seats: starter.seatAllowance,
    };
  }
  const owned = entitlements.unlockedProducts;
  return {
    planId: entitlements.planKey,
    apps: owned.filter((id) => APP_IDS.has(id)),
    extras: owned.filter((id) => EXTRA_IDS.has(id)),
    projects: entitlements.currentMetrics.projects,
    seats: entitlements.currentMetrics.seats,
  };
}

// Fills each app group to exactly the plan's allowance: owned apps, then current picks, then launched apps in catalog order.
function appsForPlan(plan, current, owned) {
  return APP_GROUPS.flatMap((group) => {
    const groupIds = CATALOG.filter(inGroup(group)).map((p) => p.id);
    const ownedInGroup = owned.filter((id) => groupIds.includes(id));
    const candidates = new Set([
      ...ownedInGroup,
      ...current.filter((id) => groupIds.includes(id)),
      ...groupIds.filter((id) => AVAILABLE_APP_IDS.has(id)),
    ]);
    return [...candidates].slice(0, Math.max(plan.productAllowances[group.id] ?? 0, ownedInGroup.length));
  });
}

const wholeNumber = new Intl.NumberFormat("en-US");
const cents = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

function money(value) {
  const rounded = Math.round(value * 100) / 100;
  return `$${Number.isInteger(rounded) ? wholeNumber.format(rounded) : cents.format(rounded)}`;
}

function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

function usageAmount(id, value) {
  if (id === "emails") return value ? `${compact.format(value / 1000)}k` : "None";
  if (id === "edgeData" && !value) return "None";
  return value >= 1000 ? `${compact.format(value / 1000)} TB` : `${wholeNumber.format(value)} GB`;
}

function usageIncluded(preset, plan) {
  return preset.allowance ? plan[preset.allowance] ?? 0 : 0;
}

// The metric a preset level resolves to: the larger of the plan allowance and what the org owns, plus the preset.
function usageMetric(preset, plan, owned, level) {
  return Math.max(usageIncluded(preset, plan), owned?.[preset.id] ?? 0) + preset.add[level];
}

function SectionHeading({ title, hint }) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className="text-base font-semibold">{title}</h2>
      {hint ? <p className="text-[13px] tabular-nums text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

// Cells split by hairlines: the gap shows the panel's border colour through.
const PANEL = "grid gap-px overflow-hidden rounded-xl border border-border bg-border";
const CELL = "bg-background transition-colors focus-visible:relative focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

// Drawn, not a real input: the whole cell around it is the control.
function CheckMark({ on, locked }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors",
        !on && "border-border-strong",
        on && (locked ? "border-transparent bg-surface-strong text-muted-foreground" : "border-primary bg-primary text-primary-foreground"),
      )}
    >
      {on ? <Check className="size-3" /> : null}
    </span>
  );
}

// One product in a panel: icon, name and what it does, its price when it costs extra, and a check when it's on.
function ProductCell({ product, on, locked, soon = false, price, note, onToggle }) {
  const Icon = PRODUCT_ICONS[product.id] ?? FallbackProductIcon;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      disabled={locked || soon}
      title={locked ? `${product.name} is in your plan` : undefined}
      onClick={onToggle}
      className={cn(CELL, "flex min-w-0 items-center gap-3 px-4 py-3 text-left enabled:hover:bg-surface-hover", soon && "text-muted-foreground")}
    >
      <Icon className={cn("size-4 shrink-0", on ? "text-foreground" : "text-muted-foreground")} strokeWidth={1.75} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{product.shortName ?? product.name}</span>
        <span className="block truncate text-xs leading-5 text-muted-foreground">{product.blurb}</span>
      </span>
      {price ? <span className="shrink-0 text-[13px] tabular-nums text-muted-foreground">{price}</span> : null}
      {note ? <span className="shrink-0 text-[13px] text-muted-foreground">{note}</span> : null}
      {soon ? null : <CheckMark on={on} locked={locked} />}
    </button>
  );
}

function Stepper({ label, value, minimum, maximum, step = 1, onChange }) {
  const stepButton =
    "flex size-[30px] items-center justify-center rounded-md text-foreground transition hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-35";
  return (
    <div className="flex shrink-0 items-center gap-1 rounded-[9px] border border-border bg-surface-subtle p-[3px]">
      <button
        type="button"
        onClick={() => onChange(Math.max(minimum, value - step))}
        disabled={value <= minimum}
        aria-label={`Decrease ${label}`}
        className={stepButton}
      >
        <Minus className="size-3.5" />
      </button>
      <span className="min-w-8 text-center text-[15px] font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(maximum, value + step))}
        disabled={value >= maximum}
        aria-label={`Increase ${label}`}
        className={stepButton}
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}

export function PlanConfigurator({
  pricingConfig,
  pricingVersionId = null,
  isAuthed,
  organizations = [],
  entitlementsByOrg = {},
  initialOrgId = "",
  canStartTrial = false,
  canBuyCredits = false,
}) {
  const router = useRouter();
  const pricing = useMemo(() => createPricing(pricingConfig, pricingVersionId), [pricingConfig, pricingVersionId]);
  const { plans, products, productCategories, usageRates, usageSteps, yearlyMultiplier, trialDays, page, getPlan, getPlanRank, includedApps } = pricing;
  const usagePresets = useMemo(() => USAGE_ROWS.map((row) => ({ ...row, add: [0, ...usageSteps[row.id]] })), [usageSteps]);
  const categoryRates = useMemo(() => Object.fromEntries(productCategories.map((c) => [c.id, c.rate])), [productCategories]);
  const monthsFree = 12 - yearlyMultiplier;
  const monthsFreeLabel = monthsFree > 0 ? plural(monthsFree, "month", "months") : null;
  const billingTabs = [
    { label: "Monthly", value: "month" },
    { label: monthsFreeLabel ? `Yearly · ${monthsFreeLabel} free` : "Yearly", value: "year" },
  ];
  const trialPlan = getPlan("basic");
  const startOrgId = initialOrgId || organizations[0]?.id || "";
  const initialConfig = configForEntitlements(entitlementsByOrg[startOrgId], plans);
  const [billing, setBilling] = useState("month");
  const [selectedOrgId, setSelectedOrgId] = useState(startOrgId);
  const [planId, setPlanId] = useState(initialConfig.planId);
  const [apps, setApps] = useState(initialConfig.apps);
  const [extras, setExtras] = useState(initialConfig.extras);
  const [team, setTeam] = useState({ projects: initialConfig.projects, seats: initialConfig.seats });
  const [usage, setUsage] = useState(LIGHT_USAGE);
  const [checkingOut, setCheckingOut] = useState(false);
  const [trialOpen, setTrialOpen] = useState(false);

  const entitlements = entitlementsByOrg[selectedOrgId] || null;
  const hasSubscription = Boolean(entitlements?.hasPaidPlan);
  const isTrial = Boolean(entitlements?.isTrial);
  const ownedProducts = useMemo(() => (hasSubscription ? entitlements.unlockedProducts : []), [hasSubscription, entitlements]);
  const ownedMetrics = hasSubscription ? entitlements.currentMetrics : null;
  // Retired extras stay visible only to an org that bought them.
  const extraProducts = useMemo(
    () => products.filter((p) => EXTRA_CATEGORIES.includes(p.category) && (!p.retired || ownedProducts.includes(p.id))),
    [products, ownedProducts],
  );
  const plan = plans.find((p) => p.id === planId) || plans[0];
  // A yearly plan only changes within its year, so monthly isn't offered.
  const ownsYearly = hasSubscription && entitlements.billingInterval === "year";
  const isYearly = ownsYearly || billing === "year";
  const multiplier = isYearly ? yearlyMultiplier : 1;
  const per = isYearly ? "/yr" : "/mo";

  const isDowngrade = (p) => hasSubscription && getPlanRank(p.id) < entitlements.planRank;
  const isCurrent = (p) => (hasSubscription || isTrial) && p.id === entitlements.planKey;
  const isOwned = (productId) => ownedProducts.includes(productId);

  // Switching organization re-opens the configurator on that org's own plan.
  function selectOrg(orgId) {
    const config = configForEntitlements(entitlementsByOrg[orgId], plans);
    setSelectedOrgId(orgId);
    setPlanId(config.planId);
    setApps(config.apps);
    setExtras(config.extras);
    setTeam({ projects: config.projects, seats: config.seats });
    setUsage(LIGHT_USAGE);
  }

  // Switching plan resets apps, team, usage and extras to what that plan includes; owned products and metrics stay as floors.
  function selectPlan(nextPlan) {
    if (nextPlan.id === planId) return;
    setPlanId(nextPlan.id);
    setApps(appsForPlan(nextPlan, apps, ownedProducts));
    setExtras([]);
    setTeam({
      projects: Math.max(nextPlan.projectAllowance, ownedMetrics?.projects ?? 0),
      seats: Math.max(nextPlan.seatAllowance, ownedMetrics?.seats ?? 0),
    });
    setUsage(LIGHT_USAGE);
  }

  const toggleIn = (setter, productId) => {
    if (isOwned(productId)) return; // owned products stay locked on
    setter((current) => (current.includes(productId) ? current.filter((id) => id !== productId) : [...current, productId]));
  };

  // Projects/seats below the allowance are sent at the allowance so a purchase records the plan's full grant.
  const chosenMetrics = useMemo(() => {
    const usageMetrics = Object.fromEntries(
      usagePresets.map((preset) => [preset.id, usageMetric(preset, plan, ownedMetrics, usage[preset.id])]),
    );
    return {
      projects: Math.max(team.projects, plan.projectAllowance),
      seats: Math.max(team.seats, plan.seatAllowance),
      ...usageMetrics,
      bandwidth: Math.max(usageMetrics.storage * 5, ownedMetrics?.bandwidth ?? 0),
    };
  }, [plan, ownedMetrics, team, usage, usagePresets]);

  const selectedProducts = useMemo(
    () => Array.from(new Set([...ownedProducts, ...apps, ...extras, ...INCLUDED_PRODUCT_IDS])),
    [ownedProducts, apps, extras],
  );

  // Checkout charges from this same quote, which also works out the AI credits.
  const quote = useMemo(
    () => quoteCheckout(pricing, { entitlements, planId: plan.id, selectedProducts, metrics: chosenMetrics, isYearly }),
    [pricing, entitlements, plan.id, selectedProducts, chosenMetrics, isYearly],
  );
  const { estimate, metrics } = quote;
  const dueToday = quote.dueCents / 100;
  const noChange = quote.kind === "none";
  const added = estimate.total - (hasSubscription ? entitlements.monthlyTotal : 0);

  // Monthly receipt lines past the plan price; only what's actually charged.
  const lines = useMemo(() => {
    const out = [];
    const push = (label, value) => {
      if (value > 0) out.push({ label, value });
    };
    for (const group of APP_GROUPS) {
      const cost = estimate.productCosts[group.id];
      if (cost) push(plural(cost.billable, ...group.extra), cost.cost);
    }
    push(plural(metrics.projects - plan.projectAllowance, "extra project", "extra projects"), estimate.projectCost);
    push(plural(metrics.seats - plan.seatAllowance, "extra person", "extra people"), estimate.seatCost);
    for (const preset of usagePresets) {
      const included = usageIncluded(preset, plan);
      const amount = usageAmount(preset.id, metrics[preset.id] - included);
      push(`${preset.label} ${included > 0 ? "+" : ""}${amount}`, estimate[preset.cost]);
    }
    // Only an org that bought extra credits inside its plan, before packs, has this line.
    push(`AI credits +${wholeNumber.format(estimate.extraCredits)}`, estimate.aiCost);
    push(`Transfer +${usageAmount("storage", metrics.bandwidth - metrics.storage * 5)}`, estimate.bandwidthCost);
    // Extras carry no plan allowance, so each selected one is billed at its own price.
    for (const product of extraProducts) {
      if (product.comingSoon || !selectedProducts.includes(product.id)) continue;
      push(product.shortName ?? product.name, product.price ?? categoryRates[product.category]);
    }
    return out;
  }, [estimate, metrics, plan, selectedProducts, usagePresets, extraProducts, categoryRates]);

  async function handleCheckout() {
    if (!isAuthed) {
      router.push(`/login?next=${encodeURIComponent("/pricing")}`);
      return;
    }
    if (!organizations.length) {
      toast.error("Create an organization first to purchase a plan.");
      router.push("/org");
      return;
    }
    if (!selectedOrgId) {
      toast.error("Select an organization for this plan.");
      return;
    }
    setCheckingOut(true);
    try {
      const result = await createCheckoutAction({
        planId: plan.id,
        selectedProducts,
        metrics,
        isYearly,
        organizationId: selectedOrgId,
        pricingVersionId,
      });
      if (result?.url) {
        trackCheckoutStarted({ planId: plan.id, isYearly, productCount: selectedProducts.length });
        window.location.href = result.url;
        return;
      }
      if (result?.error === "auth") {
        router.push(`/login?next=${encodeURIComponent("/pricing")}`);
      } else if (result?.error === "price_changed") {
        toast.error("Our pricing was just updated. Check the new total, then continue.");
        router.refresh();
      } else if (result?.error === "invalid_org") {
        toast.error("You don't have access to that organization.");
      } else if (result?.error === "stripe_unconfigured") {
        toast.error("Payments aren't set up yet, so checkout is unavailable.");
      } else if (result?.error === "no_change") {
        toast.error("There's nothing new to purchase for this configuration.");
      } else if (result?.error === "downgrade_blocked") {
        toast.error("You can't remove what your plan already includes. To move to a smaller plan, cancel the current one first.");
      } else {
        toast.error("Couldn't start checkout. Please try again.");
      }
    } catch {
      toast.error("Couldn't start checkout. Please try again.");
    } finally {
      setCheckingOut(false);
    }
  }

  function openTrial() {
    if (!isAuthed) {
      router.push(`/login?next=${encodeURIComponent("/pricing")}`);
      return;
    }
    if (!organizations.length) {
      toast.error("Create an organization first to start a trial.");
      router.push("/org");
      return;
    }
    setTrialOpen(true);
  }

  // A trial that started without apps can still choose them, whoever opens this page.
  const trialNeedsApps = needsTrialApps(entitlements);
  const showTrial = page.showTrial && !hasSubscription && !isTrial && (!isAuthed || canStartTrial);
  const ctaLabel = hasSubscription
    ? noChange
      ? "No changes to pay for"
      : `Upgrade for ${money(dueToday)}`
    : "Continue to checkout";
  const summary = hasSubscription
    ? `Due today ${money(dueToday)}`
    : lines.length
      ? `${plan.name} + ${plural(lines.length, "extra", "extras")}`
      : `${plan.name} plan`;

  return (
    <>
      <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
        <div className="max-w-[680px]">
          <h2
            id="plans-heading"
            className="text-balance text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] [font-family:var(--font-display)]"
          >
            {page.plansHeading}
          </h2>
          <p className="mt-[18px] max-w-[600px] text-pretty text-base leading-[26px] text-muted-foreground">
            {page.plansDescription}
          </p>
        </div>
        <SegmentedTabs tabs={ownsYearly ? billingTabs.slice(1) : billingTabs} value={isYearly ? "year" : "month"} onChange={setBilling} className="shrink-0" />
      </div>

      <div id="plan-builder" className="mt-12 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_352px]">
        <div className="min-w-0">
          <div className="rounded-2xl border border-border bg-surface-subtle">
            <section className="border-b border-border p-5 sm:p-6" aria-label="Plan">
              <SectionHeading title="Plan" hint={hasSubscription ? "Upgrades only charge the difference" : null} />
              <div role="radiogroup" aria-label="Plan" className="grid gap-3 sm:grid-cols-3">
                {plans.map((p) => {
                  const selected = p.id === plan.id;
                  const downgrade = isDowngrade(p);
                  const badge = isCurrent(p) ? (isTrial ? "On trial" : "Current") : p.featured && !hasSubscription ? "Most popular" : null;
                  const limits = [
                    { icon: LayoutGrid, value: includedApps(p, "core"), one: "app", many: "apps" },
                    { icon: Wrench, value: includedApps(p, "addon"), one: "tool", many: "tools" },
                    { icon: FolderKanban, value: p.projectAllowance, one: "project", many: "projects" },
                    { icon: Users, value: p.seatAllowance, one: "person", many: "people" },
                    { icon: Coins, value: wholeNumber.format(p.aiAllowance), many: "AI credits", wide: true },
                  ];
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={downgrade}
                      title={downgrade ? "To move to a smaller plan, cancel your current plan first." : undefined}
                      onClick={() => selectPlan(p)}
                      className={cn(
                        "flex flex-col rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        selected ? "border-foreground bg-background" : "border-border bg-background enabled:hover:border-border-strong",
                        downgrade && "cursor-not-allowed opacity-50",
                      )}
                    >
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold">{p.name}</span>
                        {badge ? <span className="text-xs text-muted-foreground">{badge}</span> : null}
                      </span>
                      <span className="mt-2 flex items-baseline gap-1">
                        <span className="text-[28px] font-semibold leading-none tracking-[-0.03em] tabular-nums [font-family:var(--font-display)]">
                          {money(p.price * multiplier)}
                        </span>
                        <span className="text-[13px] text-muted-foreground">{per}</span>
                      </span>
                      <span className="@container mt-4 border-t border-border pt-3 text-[13px]">
                        <span className="grid gap-2 @[11rem]:grid-cols-2">
                          {limits.map(({ icon: Icon, value, one, many, wide }) => (
                            <span key={many} className={cn("flex min-w-0 items-center gap-1.5 whitespace-nowrap", wide && "@[11rem]:col-span-2")}>
                              <Icon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                              <span className="font-medium tabular-nums">{value}</span>
                              <span className="text-muted-foreground">{value === 1 ? one : many}</span>
                            </span>
                          ))}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              {showTrial || trialNeedsApps ? (
                <p className="mt-4 text-[13px] text-muted-foreground">
                  {showTrial ? "New to Geiger? " : "Your trial has no apps yet. "}
                  <button
                    type="button"
                    onClick={openTrial}
                    className="rounded-sm font-medium text-foreground underline underline-offset-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {showTrial ? `Try ${trialPlan.name} free for ${trialDays} days` : "Choose your trial apps"}
                  </button>
                  {showTrial ? ", no card needed." : null}
                </p>
              ) : null}
            </section>

            <section className="border-b border-border p-5 sm:p-6" aria-label="Apps">
              <div className="flex flex-col gap-6">
                {APP_GROUPS.map((group) => {
                  const rate = categoryRates[group.id];
                  const offered = products.filter(inGroup(group));
                  const chosen = apps.filter((id) => offered.some((p) => p.id === id));
                  // An app the plan was bought with but no longer sold still takes one of its slots.
                  const taken = products.filter((p) => p.category === group.id && p.retired && isOwned(p.id)).length;
                  const free = Math.max(0, (plan.productAllowances[group.id] ?? 0) - taken);
                  const included = Math.min(free, offered.length);
                  return (
                    <div key={group.id} role="group" aria-label={group.name}>
                      <SectionHeading
                        title={group.name}
                        hint={
                          offered.every((p) => isOwned(p.id))
                            ? "All in your plan"
                            : included === offered.length
                              ? "All included"
                              : `${included} included, then ${money(rate)}/mo each`
                        }
                      />
                      <div className={cn(PANEL, "sm:grid-cols-3")}>
                        {offered.map((product) => {
                          const on = chosen.includes(product.id);
                          const locked = isOwned(product.id);
                          return (
                            <ProductCell
                              key={product.id}
                              product={product}
                              on={on}
                              locked={locked}
                              price={on && !locked && chosen.indexOf(product.id) >= free ? `+${money(rate)}` : null}
                              onToggle={() => toggleIn(setApps, product.id)}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="border-b border-border p-5 sm:p-6" aria-label="Team">
              <SectionHeading title="Team" />
              <div className={cn(PANEL, "sm:grid-cols-2")}>
                {TEAM.map((item) => {
                  const minimum = ownedMetrics?.[item.id] ?? 1;
                  return (
                    <div key={item.id} className="flex items-center justify-between gap-3 bg-background px-4 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{item.label}</p>
                        <p className="text-xs leading-5 tabular-nums text-muted-foreground">
                          {plan[item.allowance]} included, then {money(usageRates[item.rate])}/mo each
                        </p>
                      </div>
                      <Stepper
                        label={item.label}
                        value={team[item.id]}
                        minimum={minimum}
                        maximum={Math.max(METRIC_MAX[item.id], minimum)}
                        step={METRIC_STEP[item.id]}
                        onChange={(value) => setTeam((current) => ({ ...current, [item.id]: value }))}
                      />
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="border-b border-border p-5 sm:p-6" aria-label="Usage">
              <SectionHeading title="Usage" hint={hasSubscription ? "Light keeps what you have today" : "Light is what your plan includes"} />
              <div className="overflow-hidden rounded-xl border border-border bg-background">
                <div aria-hidden="true" className="grid grid-cols-3 border-b border-border text-xs text-muted-foreground sm:grid-cols-4">
                  <span className="hidden sm:block" />
                  {USAGE_LEVELS.map((levelName) => (
                    <span key={levelName} className="px-4 py-2">
                      {levelName}
                    </span>
                  ))}
                </div>
                <div className="divide-y divide-border">
                  {usagePresets.map((preset) => (
                    <div key={preset.id} role="radiogroup" aria-label={preset.label} className="grid grid-cols-3 items-stretch sm:grid-cols-4">
                      <span className="col-span-3 px-4 pt-3 text-sm font-medium sm:col-span-1 sm:self-center sm:py-3">{preset.label}</span>
                      {USAGE_LEVELS.map((levelName, level) => {
                        const value = usageMetric(preset, plan, ownedMetrics, level);
                        const cost = pricing.computeEstimate({ planId: plan.id, metrics: { ...metrics, [preset.id]: value } })[preset.cost];
                        const selected = usage[preset.id] === level;
                        return (
                          <button
                            key={levelName}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            aria-label={`${levelName}: ${usageAmount(preset.id, value)}${cost > 0 ? `, ${money(cost)} a month` : ""}`}
                            onClick={() => setUsage((current) => ({ ...current, [preset.id]: level }))}
                            className={cn(CELL, "flex items-center gap-2 px-4 py-3 text-left text-[13px] tabular-nums", selected ? "text-foreground" : "text-muted-foreground hover:bg-surface-hover")}
                          >
                            <span
                              aria-hidden="true"
                              className={cn("flex size-3.5 shrink-0 items-center justify-center rounded-full border", selected ? "border-foreground" : "border-border-strong")}
                            >
                              {selected ? <span className="size-1.5 rounded-full bg-foreground" /> : null}
                            </span>
                            <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                              <span className={cn(selected && "font-medium")}>{usageAmount(preset.id, value)}</span>
                              {cost > 0 ? <span className="text-xs text-muted-foreground">+{money(cost)}</span> : null}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                  <div className="grid gap-y-1 px-4 py-3 sm:grid-cols-4 sm:items-center sm:px-0">
                    <span className="text-sm font-medium sm:px-4">AI credits</span>
                    <p className="text-[13px] text-muted-foreground sm:col-span-3 sm:px-4">
                      <span className="font-medium tabular-nums text-foreground">{wholeNumber.format(metrics.aiCredits)} a month.</span>{" "}
                      Extra credits cost {money(usageRates.aiPer1000)} per 1,000, paid once and kept until used.{" "}
                      {canBuyCredits && entitlements?.hasSubscription ? (
                        <Link href={creditsPath(selectedOrgId)} className="font-medium text-foreground underline underline-offset-[3px]">
                          Buy Credits
                        </Link>
                      ) : null}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="p-5 sm:p-6" aria-label="Add-ons">
              <SectionHeading title="Add-ons" />
              <div className={PANEL}>
                {extraProducts.map((product) => {
                  const locked = isOwned(product.id);
                  const soon = Boolean(product.comingSoon) && !locked;
                  return (
                    <ProductCell
                      key={product.id}
                      product={product}
                      on={locked || extras.includes(product.id)}
                      locked={locked}
                      soon={soon}
                      price={locked || soon ? null : `${money(product.price ?? categoryRates[product.category])}/mo`}
                      note={locked ? "In your plan" : soon ? "Coming soon" : null}
                      onToggle={() => toggleIn(setExtras, product.id)}
                    />
                  );
                })}
              </div>
            </section>
          </div>

          {/* Mobile-only running total; sticks while the configurator scrolls and parks above the receipt. */}
          <div className="sticky bottom-0 z-20 -mx-4 mt-4 flex items-center justify-between gap-3 border-t border-border bg-background px-4 pb-5 pt-3 sm:-mx-6 sm:px-6 lg:hidden">
            <div className="min-w-0">
              <div className="flex items-baseline gap-1">
                <span className="text-[26px] font-semibold leading-none tracking-[-0.03em] [font-family:var(--font-display)]">
                  {money(estimate.total * multiplier)}
                </span>
                <span className="text-xs text-muted-foreground">{per}</span>
              </div>
              <p className="mt-1 truncate text-xs text-muted-foreground">{summary}</p>
            </div>
            <Button asChild size="lg" className="shrink-0">
              <a href="#pricing-receipt">
                Review
                <ArrowDown className="size-4" />
              </a>
            </Button>
          </div>
        </div>

        <aside
          id="pricing-receipt"
          className="scroll-mt-24 overflow-hidden rounded-2xl border border-border-strong bg-background lg:sticky lg:top-[72px]"
          aria-label="Your total"
        >
          <div className="border-b border-border p-6">
            <p className="text-sm text-muted-foreground">
              {plan.name} plan, billed {isYearly ? "yearly" : "monthly"}
            </p>
            <div className="mt-3 flex items-baseline gap-1.5">
              <RollingNumber
                value={money(estimate.total * multiplier)}
                className="text-[52px] font-semibold leading-none tracking-[-0.04em] [font-family:var(--font-display)]"
              />
              <span className="text-sm text-muted-foreground">{per}</span>
            </div>
            {monthsFreeLabel ? (
              <p className="mt-3 text-[13px] text-muted-foreground">
                {isYearly ? `Includes ${monthsFreeLabel} free` : `Pay yearly and get ${monthsFreeLabel} free`}
              </p>
            ) : null}
          </div>

          <dl className="flex flex-col gap-2.5 px-6 py-5 text-sm">
            {[{ label: `${plan.name} plan`, value: plan.price }, ...lines].map((line) => (
              <div key={line.label} className="flex items-baseline justify-between gap-3">
                <dt className="text-muted-foreground">{line.label}</dt>
                <dd className="tabular-nums">{money(line.value * multiplier)}</dd>
              </div>
            ))}
          </dl>

          {hasSubscription ? (
            <dl className="flex flex-col gap-2.5 border-t border-border px-6 py-5 text-sm">
              {quote.kind === "extend" ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Added to your plan</dt>
                  <dd className="tabular-nums">
                    {money(added * multiplier)}
                    {per}
                  </dd>
                </div>
              ) : null}
              {quote.creditCents > 0 ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">{ownsYearly || !isYearly ? "You already pay" : "Unused days on your plan"}</dt>
                  <dd className="tabular-nums">−{money(quote.creditCents / 100)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-3 font-semibold">
                <dt>Due today</dt>
                <dd className="tabular-nums">{money(dueToday)}</dd>
              </div>
              {noChange ? null : (
                <p className="text-[13px] leading-5 text-muted-foreground">
                  {quote.kind === "extend"
                    ? `For the ${plural(quote.daysLeft, "day", "days")} left on your plan. Its end date stays the same.${quote.usageInFull ? " Emails and AI credits you add are charged for a full month." : ""}`
                    : `Starts a new ${isYearly ? "year" : "month"} today.`}
                </p>
              )}
            </dl>
          ) : null}

          <div className="border-t border-border p-4">
            {isAuthed && organizations.length > 0 ? (
              <Select value={selectedOrgId} onValueChange={selectOrg}>
                <SelectTrigger className="ph-no-capture mb-2.5 w-full" aria-label="Organization to apply this plan to">
                  <span className="flex min-w-0 items-center gap-1">
                    <span className="text-muted-foreground mr-2">Apply to</span>
                    <SelectValue placeholder="Select organization" />
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {organizations.map((org) => (
                    <SelectItem key={org.id} value={org.id} className="ph-no-capture">
                      {org.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
            {isAuthed && organizations.length === 0 ? (
              <p className="mb-2.5 rounded-lg border border-border bg-surface-subtle px-3 py-2 text-xs text-muted-foreground">
                You&apos;ll need an organization to apply this plan to.{" "}
                <Link href="/org" className="font-medium text-foreground underline-offset-2 hover:underline">
                  Create one
                </Link>
                .
              </p>
            ) : null}
            <Button size="lg" className="w-full" onClick={handleCheckout} disabled={checkingOut || noChange}>
              {checkingOut ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Starting checkout…
                </>
              ) : (
                <>
                  {ctaLabel}
                  {noChange ? null : <ArrowRight className="size-4" />}
                </>
              )}
            </Button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              Secure checkout with
              <StripeLogo className="h-4 w-auto text-foreground" />
            </p>
          </div>
        </aside>
      </div>

      {trialOpen ? (
        <TrialDialog
          open
          onOpenChange={setTrialOpen}
          plan={trialPlan}
          trialDays={trialDays}
          organizations={organizations}
          entitlementsByOrg={entitlementsByOrg}
          initialOrgId={selectedOrgId}
        />
      ) : null}
    </>
  );
}
