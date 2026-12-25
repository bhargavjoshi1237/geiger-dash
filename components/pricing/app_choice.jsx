"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { PRODUCT_ICONS, FallbackProductIcon } from "@/lib/pricing/product-icons";

// One app in a pick-your-apps dialog (free plan and trial).
export function AppChoice({ app, selected, disabled = false, onToggle }) {
  const Icon = PRODUCT_ICONS[app.id] ?? FallbackProductIcon;
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={() => onToggle(app.id)}
      className={cn(
        "flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45",
        selected
          ? "border-foreground bg-surface-active"
          : "border-border bg-surface-card enabled:hover:border-border-strong enabled:hover:bg-surface-hover",
      )}
    >
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-md border",
          selected ? "border-border-strong bg-background text-foreground" : "border-border text-muted-foreground",
        )}
      >
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{app.name}</span>
        <span className="block truncate text-xs text-muted-foreground">{app.detail}</span>
      </span>
      <span
        className={cn(
          "flex size-4 shrink-0 items-center justify-center rounded-full border",
          selected ? "border-foreground bg-foreground text-background" : "border-border-strong",
        )}
      >
        {selected ? <Check className="size-3" /> : null}
      </span>
    </button>
  );
}
