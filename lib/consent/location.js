const STORAGE_KEY = "geiger_visitor_location";

// The visitor's country and state, asked once per tab; an empty answer makes c15t apply its strictest rule.
export async function getVisitorLocation() {
  try {
    const stored = window.sessionStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch {}
  try {
    const response = await fetch("/api/visitor-location");
    if (!response.ok) return {};
    const location = await response.json();
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(location));
    } catch {}
    return location;
  } catch {
    return {};
  }
}
