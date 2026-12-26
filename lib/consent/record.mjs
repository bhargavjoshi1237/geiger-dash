// Raise this when the banner wording changes, so each record shows which text the visitor saw.
export const CONSENT_BANNER_VERSION = 1;

const MODELS = ["opt-in", "opt-out"];
const matching = (value, pattern) => (typeof value === "string" && pattern.test(value) ? value : null);

// Turns browser input into a consent_records row, or null when it isn't a real choice.
export function toConsentRecord(input) {
  const subjectId = matching(input?.subjectId, /^[A-Za-z0-9_-]{8,64}$/);
  if (!subjectId || typeof input.measurement !== "boolean" || !MODELS.includes(input.model)) return null;
  return {
    subject_id: subjectId,
    measurement: input.measurement,
    model: input.model,
    policy_id: matching(input.policyId, /^[a-z0-9_]{1,64}$/),
    country: matching(input.country, /^[A-Z]{2}$/),
    region: matching(input.region, /^[A-Z0-9]{1,3}$/),
    gpc: input.gpc === true,
    banner_version: CONSENT_BANNER_VERSION,
  };
}
