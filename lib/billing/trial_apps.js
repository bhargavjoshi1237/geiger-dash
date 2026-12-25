// Which apps a trial opens, shared by the trial dialog and the server action that validates it.
import { products as CATALOG } from "../pricing/plans.js";
import { AVAILABLE_PRODUCT_APPS } from "../org/product-apps.js";

const CATEGORY = new Map(CATALOG.map((product) => [product.id, product.category]));

// Notes comes with every plan, so it's added rather than picked.
export const TRIAL_INCLUDED_APP = "notes";

export const TRIAL_GROUPS = [
  { id: "core", name: "Main app", many: "main apps" },
  { id: "addon", name: "Tool", many: "tools" },
];

export const TRIAL_APPS = AVAILABLE_PRODUCT_APPS.filter((app) => !app.retired)
  .map(({ id, name, detail }) => ({ id, name, detail, group: CATEGORY.get(id) }))
  .filter((app) => TRIAL_GROUPS.some((group) => group.id === app.group));

// Checks a pick against what the trial plan includes. -> { products } to save, or { error }.
export function resolveTrialApps(picked, plan) {
  const ids = new Set(Array.isArray(picked) ? picked : []);
  const chosen = TRIAL_APPS.filter((app) => ids.has(app.id));
  if (!chosen.length) return { error: "no_apps" };

  const overAllowance = TRIAL_GROUPS.some(
    (group) => chosen.filter((app) => app.group === group.id).length > (plan?.productAllowances?.[group.id] ?? 0),
  );
  if (overAllowance) return { error: "too_many_apps" };

  return { products: [...chosen.map((app) => app.id), TRIAL_INCLUDED_APP] };
}
