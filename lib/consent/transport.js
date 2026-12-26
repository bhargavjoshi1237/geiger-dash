import { createOfflineTransport } from "@c15t/core";
import { recordConsentChoice } from "./actions";
import { getVisitorLocation } from "./location";
import { policyRules } from "./policy.mjs";

const local = createOfflineTransport({ policyRules, acknowledgeNoRecords: true });

// c15t picks the rule in the browser from Vercel's location; each choice is also logged in public.consent_records.
export const consentTransport = {
  ...local,
  async init(context) {
    const location = await getVisitorLocation();
    return local.init({ ...context, overrides: { ...location, ...context.overrides } });
  },
  async save(payload, context) {
    const inputs = payload.decisionInputs;
    // A failed log must never block or undo the visitor's choice.
    recordConsentChoice({
      subjectId: payload.subjectId,
      measurement: payload.consents.measurement,
      model: payload.model,
      policyId: inputs?.policyId,
      country: inputs?.country,
      region: inputs?.region,
      gpc: inputs?.gpc,
    }).catch((error) => console.error("[consent] choice was not logged", error));
    return local.save(payload, context);
  },
};
