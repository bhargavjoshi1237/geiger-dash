export const DEFAULT_SELECTED_PRODUCT_IDS = ["flow"];

// Neutral letter badge for projects without a logo.
export const PROJECT_BADGE_CLASS = "bg-surface-strong text-foreground";

export function formatDate(value) {
  if (!value) return "Unknown date";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

export function launchHref(product) {
  if (product.projectId) return `${product.href}/project/${product.projectId}`;
  return product.href;
}

export const ERROR_MESSAGES = {
  missing_organization_id: "Organization ID is missing.",
  organization_not_found: "That organization could not be found.",
  forbidden: "You do not have access to manage projects for this organization.",
  project_not_found: "That project isn't in this organization.",
  invalid_products: "One or more selected products were invalid.",
  project_create_failed: "The project could not be created.",
  plan_create_failed: "The project plan could not be saved.",
  link_create_failed: "The organization link could not be saved.",
  project_rename_failed: "The project could not be renamed.",
  project_update_failed: "The project could not be updated.",
  project_delete_failed: "The project could not be deleted.",
  plan_product_locked: "One or more selected products aren't in your plan.",
  plan_limit_projects: "You've reached your plan's project limit. Upgrade to add more.",
};
