/**
 * Platform registry — map regions to e-commerce adapters.
 *
 * MVP implements Hong Kong (HKTVmall) only. The other regions are
 * intentionally listed as null so the call site is symmetric and
 * the "what regions can we ship to?" answer is a single lookup.
 *
 * Adding a new region (e.g. Taiwan/Shopee):
 *   1. Implement `lib/ecommerce/platforms/shopee.ts`
 *   2. Add JSON catalogs under `lib/ecommerce/catalogs/shopee-tw-*.json`
 *   3. Replace `tw: null` below with `tw: ShopeeAdapter("tw")`
 *   4. Add tw → "Shopee" mapping to the display name lookup
 *   No interface changes required.
 */

import type { EcommercePlatform } from "./types";
import type { NutrientKey, Region } from "../types";
import { HKTVmallAdapter } from "./platforms/hktvmall";
import type { EcommerceProduct } from "./types";

export const PLATFORM_REGISTRY: Record<Region, EcommercePlatform | null> = {
  hk: HKTVmallAdapter,
  // Future expansion. Today the dashboard simply hides product cards
  // for users in these regions.
  tw: null,
  sg: null,
  my: null,
  th: null,
  jp: null,
  kr: null,
  unknown: null,
};

/**
 * Look up the platform for a region, or null if we don't have a
 * partner there yet. The "yet" matters: callers should render
 * "Shopping not available in your region yet" rather than silently
 * hide the section.
 */
export function getPlatformForRegion(region: Region): EcommercePlatform | null {
  return PLATFORM_REGISTRY[region];
}

/**
 * Convenience helper used by the dashboard card: take a region + a
 * single nutrient gap, return up to `limit` recommended products.
 * Returns `[]` if the region isn't supported (caller decides UI).
 */
export function recommendProducts(
  region: Region,
  nutrient: NutrientKey,
  limit = 3,
): EcommerceProduct[] {
  const platform = getPlatformForRegion(region);
  if (!platform) return [];
  return platform.recommend(nutrient, limit);
}
