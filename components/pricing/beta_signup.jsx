"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@geiger/ui";
import { BETA_APPS } from "@/lib/pricing/beta";
import { AppChoice } from "@/components/pricing/app_choice";
import { joinBetaAction } from "@/app/pricing/beta-actions";

const LOGIN_URL = `/login?next=${encodeURIComponent("/pricing")}`;

const ERRORS = {
  no_apps: "Pick at least one app.",
  invalid_org: "You don't have access to that organization.",
  already_subscribed: "This organization already has a plan, so it can't also join the free plan.",
};

// An org already on the free plan reopens with the apps it has, and one on a trial starts from its trial apps.
const betaAppsFor = (entitlements) => {
  if (entitlements?.isBeta) return entitlements.unlockedProducts;
  return entitlements?.isTrial ? entitlements.unlockedProducts.filter((id) => BETA_APPS.some((app) => app.id === id)) : [];
};

// The pricing page's beta strip; "Join" opens an app picker that puts the org on the free plan.
export function BetaSignup({
  betaPlan,
  isAuthed = false,
  organizations = [],
  entitlementsByOrg = {},
  initialOrgId = "",
  defaultOpen = false,
}) {
  const router = useRouter();
  const count = (value, one, many) => `${value} ${value === 1 ? one : many}`;
  const projects = count(betaPlan.projectAllowance, "project", "projects");
  const people = count(betaPlan.seatAllowance, "person", "people");
  const storage = `${betaPlan.storageAllowance} GB storage`;
  const aiCredits = `${betaPlan.aiAllowance} AI credits`;
  const startOrgId = initialOrgId || organizations[0]?.id || "";
  const [open, setOpen] = useState(defaultOpen);
  const [orgId, setOrgId] = useState(startOrgId);
  const [apps, setApps] = useState(() => betaAppsFor(entitlementsByOrg[startOrgId]));
  const [joining, setJoining] = useState(false);

  const entitlements = entitlementsByOrg[orgId] || null;
  const isBeta = Boolean(entitlements?.isBeta);
  const isTrial = Boolean(entitlements?.isTrial);
  const hasPaidPlan = Boolean(entitlements?.hasPaidPlan);
  // Retired apps show only to an org that already has them.
  const offeredApps = BETA_APPS.filter((app) => !app.retired || betaAppsFor(entitlements).includes(app.id));
  const allPicked = apps.length === offeredApps.length;

  function openDialog() {
    if (!isAuthed) {
      router.push(LOGIN_URL);
      return;
    }
    if (!organizations.length) {
      toast.error("Create an organization first to join.");
      router.push("/org");
      return;
    }
    setOpen(true);
  }

  function selectOrg(id) {
    setOrgId(id);
    setApps(betaAppsFor(entitlementsByOrg[id]));
  }

  const toggleApp = (id) =>
    setApps((current) => (current.includes(id) ? current.filter((app) => app !== id) : [...current, id]));

  async function handleSubmit(event) {
    event.preventDefault();
    if (!apps.length) {
      toast.error(ERRORS.no_apps);
      return;
    }
    setJoining(true);
    try {
      const result = await joinBetaAction({ organizationId: orgId, apps });
      if (result?.ok) {
        toast.success(isBeta ? "Your apps are updated." : "You're in. Your apps are unlocked.");
        setOpen(false);
        router.push(`/org/${orgId}`);
        return;
      }
      if (result?.error === "auth") {
        router.push(LOGIN_URL);
        return;
      }
      toast.error(ERRORS[result?.error] ?? "Couldn't join. Please try again.");
    } catch {
      toast.error("Couldn't join. Please try again.");
    } finally {
      setJoining(false);
    }
  }

  return (
    <>
      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-dashed border-border-strong px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <p className="flex flex-col gap-1 text-sm sm:flex-row sm:items-baseline sm:gap-3.5">
          <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-muted-foreground">{betaPlan.name}</span>
          Every app for $0: {projects}, {people}, {storage}, {aiCredits}.
        </p>
        <button
          type="button"
          onClick={openDialog}
          className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm text-sm font-semibold transition-colors hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Join
          <ArrowRight className="size-4" />
        </button>
      </div>

      <Dialog open={open} onOpenChange={(next) => !joining && setOpen(next)}>
        <DialogContent className="sm:max-w-xl">
          <form onSubmit={handleSubmit} className="grid gap-5">
            <DialogHeader>
              <DialogTitle>Join Geiger for free</DialogTitle>
              <DialogDescription>
                Pick the apps you want. They&apos;re free, with {projects}, {people}, {storage} and{" "}
                {aiCredits}.
              </DialogDescription>
            </DialogHeader>

            {organizations.length > 1 ? (
              <Field label="Organization" htmlFor="beta-org">
                <Select value={orgId} onValueChange={selectOrg}>
                  <SelectTrigger id="beta-org" className="w-full">
                    <SelectValue placeholder="Select organization" />
                  </SelectTrigger>
                  <SelectContent>
                    {organizations.map((org) => (
                      <SelectItem key={org.id} value={org.id}>
                        {org.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ) : null}

            {hasPaidPlan ? (
              <p className="rounded-lg border border-border bg-surface-subtle px-3 py-2 text-xs text-muted-foreground">
                {entitlements.planName} is already active on this organization, so it can&apos;t also join the free plan.
              </p>
            ) : (
              <div className="grid gap-2.5">
                {isTrial ? (
                  <p className="rounded-lg border border-border bg-surface-subtle px-3 py-2 text-xs text-muted-foreground">
                    This organization is on a {entitlements.planName} trial. Joining the free plan ends the trial now, and it
                    can&apos;t be started again.
                  </p>
                ) : null}
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Apps</span>
                  <button
                    type="button"
                    onClick={() => setApps(allPicked ? [] : offeredApps.map((app) => app.id))}
                    className="rounded-sm text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {allPicked ? "Clear all" : "Select all"}
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {offeredApps.map((app) => (
                    <AppChoice key={app.id} app={app} selected={apps.includes(app.id)} onToggle={toggleApp} />
                  ))}
                </div>
              </div>
            )}

            <DialogFooter className="items-center sm:justify-between">
              <span className="text-xs text-muted-foreground">
                {hasPaidPlan ? "" : `${apps.length} of ${offeredApps.length} apps selected`}
              </span>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={joining}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={joining || hasPaidPlan || !apps.length}
                  className="bg-primary text-primary-foreground"
                >
                  {joining ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Joining…
                    </>
                  ) : isBeta ? (
                    "Update apps"
                  ) : (
                    "Join"
                  )}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
