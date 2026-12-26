import { policyRulePresets as presets } from "@c15t/core";

// c15t offers both versions for these places; we use its opt-out rule there, so its opt-in twin is left out.
const REPLACED_BY_OPT_OUT = ["usPrivacyStatesOptIn", "canadaOptIn", "australiaOptIn", "japanOptIn"];

// Every "ask first" rule c15t ships, so upgrading the package brings in the countries it adds.
const askFirst = Object.entries(presets)
  .filter(([name]) => name.endsWith("OptIn") && !REPLACED_BY_OPT_OUT.includes(name))
  .map(([, preset]) => preset());

// A US or Canadian visitor whose state is unknown gets the stricter rule, in case they are in California or Quebec.
const STRICT_WHEN_REGION_UNKNOWN = { california_opt_in: "US", quebec_opt_in: "CA" };

// These start on arrival unless the browser sends Global Privacy Control; "choice" shows the banner with Decline.
const onByDefault = [
  presets.usPrivacyStatesOptOut(),
  presets.canadaOptOut(),
  presets.australiaOptOut(),
  presets.japanOptOut(),
  presets.worldOptOutNoPrompt(),
].map((rule) => ({ ...rule, prompt: "choice", privacySignals: { gpc: { denyCategories: ["marketing", "measurement"] } } }));

export const policyRules = [...askFirst, ...onByDefault].map((rule) => {
  const country = STRICT_WHEN_REGION_UNKNOWN[rule.id];
  return country ? { ...rule, match: { ...rule.match, regionFallbacks: [country] } } : rule;
});
