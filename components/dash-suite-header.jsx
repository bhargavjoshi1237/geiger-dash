"use client";

// Subpath imports, not the barrel: keeps @geiger/ui's optional peers out of the graph.
import { SuiteHeader } from "@geiger/ui/suite-header";
import { SUITE_PRODUCTS } from "@geiger/ui/suite-mega-menu";
import { useProductBadges } from "@/lib/product-badges/client";

// Docs is retired as a product; drop this filter once the pinned geiger-ui no longer lists it.
const DASH_PRODUCTS = SUITE_PRODUCTS.filter((item) => item.href !== "/docs");

// Client boundary for the shared header: product icons are components, so the list can't cross from the server <Header /> as a prop.
export function DashSuiteHeader(props) {
  const badges = useProductBadges();
  return <SuiteHeader products={DASH_PRODUCTS} badges={badges} {...props} />;
}
