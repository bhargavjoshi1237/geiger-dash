"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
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
import { AppChoice } from "@/components/pricing/app_choice";
import { TRIAL_APPS, TRIAL_GROUPS } from "@/lib/billing/trial_apps";
import { startTrialAction } from "@/app/pricing/trial-actions";
import { trackTrialStarted } from "@/lib/analytics/funnel";

const ERRORS = {
  no_apps: "Pick at least one app to try.",
  too_many_apps: "That's more apps than the trial includes. Remove one and try again.",
  trial_used: "You've already used your free trial.",
  trial_unavailable: "Free trials aren't available right now.",
  already_subscribed: "You already have an active plan.",
  org_has_plan: "This organization already has a plan.",
  org_on_trial: "This organization is already on a trial.",
  invalid_org: "You don't have access to that organization.",
};

// A trial with no apps picked unlocks nothing, so it can still choose them.
const needsApps = (entitlements) => Boolean(entitlements?.isTrial) && !entitlements.unlockedProducts.length;

function countLabel(group, count) {
  return `${count} ${count === 1 ? group.name.toLowerCase() : group.many}`;
}

// Starts the free trial on one organization with the apps picked here, up to what the trial plan includes.
export function TrialDialog({ open, onOpenChange, plan, trialDays, organizations, entitlementsByOrg, initialOrgId }) {
  const router = useRouter();
  const [orgId, setOrgId] = useState(initialOrgId);
  const [apps, setApps] = useState([]);
  const [starting, setStarting] = useState(false);

  const entitlements = entitlementsByOrg[orgId] || null;
  const choosing = needsApps(entitlements);
  const blocked = Boolean(entitlements?.hasPaidPlan) || (Boolean(entitlements?.isTrial) && !choosing);
  const groups = TRIAL_GROUPS.map((group) => {
    const options = TRIAL_APPS.filter((app) => app.group === group.id);
    return {
      ...group,
      options,
      allowance: plan.productAllowances[group.id] ?? 0,
      picked: apps.filter((id) => options.some((app) => app.id === id)),
    };
  }).filter((group) => group.allowance > 0);

  // With one slot, picking another app swaps it; with more, a full group waits for one to be removed.
  function toggle(group, id) {
    setApps((current) => {
      if (current.includes(id)) return current.filter((app) => app !== id);
      if (group.allowance === 1) return [...current.filter((app) => !group.picked.includes(app)), id];
      return [...current, id];
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setStarting(true);
    try {
      const result = await startTrialAction({ organizationId: orgId, apps });
      if (result?.ok) {
        if (!choosing) trackTrialStarted();
        toast.success(choosing ? "Your trial apps are unlocked." : `Your ${trialDays}-day ${plan.name} trial has started.`);
        onOpenChange(false);
        router.push(`/org/${orgId}`);
        return;
      }
      if (result?.error === "auth") {
        router.push(`/login?next=${encodeURIComponent("/pricing")}`);
        return;
      }
      toast.error(ERRORS[result?.error] ?? "Couldn't start your trial. Please try again.");
    } catch {
      toast.error("Couldn't start your trial. Please try again.");
    } finally {
      setStarting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !starting && onOpenChange(next)}>
      <DialogContent className="sm:max-w-xl">
        <form onSubmit={handleSubmit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>{choosing ? "Choose your trial apps" : `Start your ${trialDays}-day free trial`}</DialogTitle>
            <DialogDescription>
              {choosing ? "Your trial's end date stays the same. " : `${plan.name} is free for ${trialDays} days, with no card. It ends on its own. `}
              Pick {groups.map((group) => countLabel(group, group.allowance)).join(" and ")}. Notes is included.
            </DialogDescription>
          </DialogHeader>

          {organizations.length > 1 ? (
            <Field label="Organization" htmlFor="trial-org">
              <Select value={orgId} onValueChange={setOrgId}>
                <SelectTrigger id="trial-org" className="w-full">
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

          {blocked ? (
            <p className="rounded-lg border border-border bg-surface-subtle px-3 py-2 text-xs text-muted-foreground">
              {entitlements.isTrial
                ? "This organization is already on a trial."
                : `${entitlements.planName} is already active on this organization, so it doesn't need a trial.`}
            </p>
          ) : (
            groups.map((group) => (
              <div key={group.id} className="grid gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{group.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {group.picked.length} of {group.allowance} picked
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {group.options.map((app) => {
                    const selected = apps.includes(app.id);
                    return (
                      <AppChoice
                        key={app.id}
                        app={app}
                        selected={selected}
                        disabled={!selected && group.allowance > 1 && group.picked.length >= group.allowance}
                        onToggle={(id) => toggle(group, id)}
                      />
                    );
                  })}
                </div>
              </div>
            ))
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={starting}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={starting || blocked || !apps.length}
              className="bg-primary text-primary-foreground"
            >
              {starting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  {choosing ? "Saving…" : "Starting…"}
                </>
              ) : choosing ? (
                "Unlock apps"
              ) : (
                "Start free trial"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
