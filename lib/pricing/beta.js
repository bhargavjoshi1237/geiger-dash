// Apps a free-plan org can pick, shared by the beta dialog and the server action that validates it.
import { AVAILABLE_PRODUCT_APPS } from "@/lib/org/product-apps";

import { INCLUDED_PRODUCT_IDS } from "./plans.js";

// Notes comes with every plan, so it's added on join rather than picked.
export const BETA_APPS = AVAILABLE_PRODUCT_APPS.filter((app) => !INCLUDED_PRODUCT_IDS.includes(app.id)).map(({ id, name, detail }) => ({ id, name, detail }));
