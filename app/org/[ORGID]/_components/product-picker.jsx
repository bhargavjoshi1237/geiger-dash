"use client";

import { FolderKanban, Lock } from "lucide-react";
import { Checkbox, ExpandableSearch } from "@geiger/ui";
import { cn } from "@/lib/utils";
import { FallbackProductIcon, PRODUCT_ICONS } from "@/lib/pricing/product-icons";

// h-11 row plus its divider; holds the list's height so the dialog doesn't jump while searching.
const ROW_HEIGHT = 45;

function ProductRow({ product, state, onToggle }) {
  const Icon = PRODUCT_ICONS[product.id] || FallbackProductIcon;
  const { locked, isBlocked, isSelected, hint, description } = state;
  const BlockedIcon = locked ? Lock : FolderKanban;

  return (
    <label
      title={hint}
      className={cn(
        "flex h-11 items-center gap-3 px-4 transition-colors",
        isBlocked ? "cursor-not-allowed" : "cursor-pointer hover:bg-surface-hover",
      )}
    >
      <Icon
        className={cn("size-4 shrink-0 text-muted-foreground transition-opacity", !isSelected && "opacity-60")}
        strokeWidth={1.75}
      />
      <span
        className={cn(
          "w-20 shrink-0 truncate text-sm font-medium transition-colors",
          isSelected ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {product.name}
      </span>
      <span className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">{description}</span>
      {isBlocked ? (
        <BlockedIcon className="size-4 shrink-0 text-muted-foreground opacity-60" strokeWidth={1.75} />
      ) : (
        <Checkbox checked={isSelected} onCheckedChange={onToggle} aria-label={product.name} />
      )}
    </label>
  );
}

// Product checklist shared by the create and edit dialogs; `picker` comes from useProductPicker.
export function ProductPicker({ picker }) {
  const { search, filteredProducts, offeredProducts, selectableProducts, selected, allSelected } = picker;

  return (
    <section className="space-y-3">
      {/* As tall as the open search field, so opening it never crowds or moves the list. */}
      <div className="group/picker flex h-[42px] items-center gap-3">
        <h3 className="text-xs font-medium text-muted-foreground">Products</h3>
        <span className="text-xs tabular-nums text-muted-foreground">
          {selected.length} of {offeredProducts.length}
        </span>
        <div className="ml-auto flex min-w-0 items-center gap-2">
          {selectableProducts.length > 1 && !search && (
            <button
              type="button"
              onClick={picker.toggleAll}
              className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:group-has-[input[type=search]]/picker:hidden"
            >
              {allSelected ? "Clear all" : "Select all"}
            </button>
          )}
          {/* Enter in the search field would otherwise submit the surrounding form. */}
          <div className="contents" onKeyDown={(e) => e.key === "Enter" && e.target.tagName === "INPUT" && e.preventDefault()}>
            <ExpandableSearch
              value={search}
              onChange={picker.setSearch}
              placeholder="Search products"
              label="Search products"
              className="-mr-2 has-[input]:mr-0"
              inputClassName="focus-visible:border-input focus-visible:ring-0"
            />
          </div>
        </div>
      </div>

      <div style={{ minHeight: offeredProducts.length * ROW_HEIGHT + 1 }}>
        {filteredProducts.length ? (
          <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface-card">
            {filteredProducts.map((product) => (
              <ProductRow
                key={product.id}
                product={product}
                state={picker.stateOf(product)}
                onToggle={() => picker.toggle(product.id)}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-border py-8 text-center text-sm text-muted-foreground">
            No products match &ldquo;{search}&rdquo;.
          </p>
        )}
      </div>
    </section>
  );
}
