// Every app opens /<app>/project/<id> by public.projects.id, so launch with "id"; the per-app *_project_id columns are unused random defaults.
export const PRODUCT_APPS = [
  {
    id: "campaign",
    name: "Campaign",
    detail: "Campaign planning and delivery",
    projectColumn: "id",
    href: "/campaign",
  },
  {
    id: "flow",
    name: "Flow",
    detail: "Projects and delivery",
    projectColumn: "id",
    href: "/flow",
  },
  {
    id: "events",
    name: "Events",
    detail: "Event operations and registration",
    projectColumn: "id",
    href: "/events",
  },
  {
    id: "assets",
    name: "Assets",
    detail: "Creative asset control",
    projectColumn: "id",
    href: "/assets",
  },
  {
    id: "comms",
    name: "Comms",
    detail: "Customer messaging and support",
    projectColumn: "id",
    href: "/comms",
    available: false,
  },
  {
    id: "forms",
    name: "Forms",
    detail: "Intake and feedback",
    projectColumn: "id",
    href: "/forms",
  },
  {
    id: "grey",
    name: "Grey",
    detail: "Managed RAG and knowledge graphs",
    projectColumn: "id",
    href: "/grey",
  },
  // Retired: pickers offer it only to orgs that already have it, and it still launches for them.
  {
    id: "docs",
    name: "Docs",
    detail: "Document signing and agreements",
    projectColumn: "id",
    href: "/docs",
    retired: true,
  },
  {
    id: "content",
    name: "Content",
    detail: "Personalized content feeds",
    projectColumn: "id",
    href: "/content",
  },
  {
    id: "pods",
    name: "Pods",
    detail: "API gateway",
    projectColumn: "id",
    href: "/pods",
  },
  {
    id: "notes",
    name: "Notes",
    detail: "Docs and knowledge",
    projectColumn: "id",
    href: "/notes",
  },
  {
    id: "property",
    name: "Property",
    detail: "Real estate and property management",
    projectColumn: "id",
    href: "/property",
  },
]

// `available: false` marks announced apps with no deployment yet: they stay in the catalog but can't be picked or launched.
export const AVAILABLE_PRODUCT_APPS = PRODUCT_APPS.filter((product) => product.available !== false)