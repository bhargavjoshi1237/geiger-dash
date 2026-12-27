"use client";

// Subpath imports, not the barrel: keeps @geiger/ui's optional peers out of the graph.
import { SuiteHeader } from "@geiger/ui/suite-header";
import { SUITE_PRODUCTS } from "@geiger/ui/suite-mega-menu";
import { useProductBadges } from "@/lib/product-badges/client";

// No longer sold; drop this filter once the pinned geiger-ui stops listing them.
const RETIRED_HREFS = ["/docs", "/pods"];
const DASH_PRODUCTS = SUITE_PRODUCTS.filter((item) => !RETIRED_HREFS.includes(item.href));

// Client boundary for the shared header: product icons are components, so the list can't cross from the server <Header /> as a prop.
export function DashSuiteHeader(props) {
  const badges = useProductBadges();
  return (
    // font-sans here because not every page wrapper sets it, and the bar must look the same on all of them.
    <div data-suite-header className="contents font-sans">
      <SuiteHeader products={DASH_PRODUCTS} badges={badges} {...props} />
    </div>
  );
}
