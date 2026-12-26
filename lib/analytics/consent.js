// What c15t currently allows: "granted", "denied", or null until it has worked out the visitor's rule.
let consent = null;
let saveChoice = null;
const listeners = new Set();

export const getAnalyticsConsent = () => consent;

export function setAnalyticsConsent(next) {
  if (consent === next) return;
  consent = next;
  listeners.forEach((listener) => listener());
}

export function onAnalyticsConsentChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// The consent provider registers c15t's save command here, so settings elsewhere on the page can use it.
export function registerConsentSaver(save) {
  saveChoice = save;
  return () => {
    if (saveChoice === save) saveChoice = null;
  };
}

export const chooseAnalyticsConsent = (allowed) => saveChoice?.(allowed);
