// Turns an AI credit balance into the words and numbers the usage and credits pages show.
const nf = new Intl.NumberFormat("en-US");
const day = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });

// Balances keep fractions of a credit; people see whole ones, with used rounded up so what's left is never overstated.
export function creditView({ included, used, extra, left, resetsAt, recent }) {
  const usedWhole = Math.min(included, Math.ceil(used));
  const extraWhole = Math.floor(extra);
  const total = Math.floor(left);
  const resets = resetsAt ? day.format(new Date(resetsAt)) : null;
  const summary = total
    ? `${nf.format(total)} ${total === 1 ? "credit" : "credits"} left to use.`
    : `No credits left. AI works again when you buy more${resets ? `, or when your plan credits reset on ${resets}` : ""}.`;

  return {
    summary,
    // Free and trial organizations get one amount that never resets, so they have no monthly row.
    plan: included
      ? {
          note: resets ? `Resets ${resets}` : "Resets every month",
          count: `${nf.format(usedWhole)} of ${nf.format(included)}`,
          percent: (usedWhole / included) * 100,
          status: usedWhole < included ? `${nf.format(included - usedWhole)} left` : "All used",
          alert: usedWhole >= included && !extraWhole,
        }
      : null,
    extra: {
      name: included ? "Extra credits" : "Credits",
      note: included ? "Used after your plan credits. They don't expire." : "These don't reset or expire.",
      count: nf.format(extraWhole),
      status: "left",
      alert: !included && !extraWhole,
    },
    recent: recent.map(({ appId, credits }) => ({ appId, count: nf.format(Math.ceil(credits)) })),
  };
}
