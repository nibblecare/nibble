/**
 * HKTVmall affiliate adapter.
 *
 * MVP scope: hardcoded JSON catalogs per nutrient. Future iterations
 * can swap to a live API call once we onboard with their affiliate
 * program properly. The interface deliberately doesn't expose async
 * methods because the catalog is local — no network call needed.
 */

import type {
  CatalogEntry,
  EcommercePlatform,
  EcommerceProduct,
  NutrientTag,
} from "../types";
import { nutrientToTag } from "../types";
import type { NutrientKey } from "../../types";

import ironCatalog from "../catalogs/hktvmall-iron.json";
import folateCatalog from "../catalogs/hktvmall-folate.json";
import calciumCatalog from "../catalogs/hktvmall-calcium.json";

/** Nibble's affiliate tracking ID — replace once registered with HKTVmall. */
const AFFILIATE_TAG = process.env.NEXT_PUBLIC_HKTVMALL_AFFILIATE_ID || "nibble";

const CATALOGS: Partial<Record<NutrientTag, CatalogEntry[]>> = {
  iron: ironCatalog as CatalogEntry[],
  folate: folateCatalog as CatalogEntry[],
  calcium: calciumCatalog as CatalogEntry[],
};

function withAffiliate(url: string, tag: NutrientTag): string {
  // HKTVmall doesn't expose a documented affiliate URL parameter for
  // search results, so we attach UTM-style trackers that the affiliate
  // dashboard reads.
  const sep = url.includes("?") ? "&" : "?";
  const utm = new URLSearchParams({
    utm_source: "nibble",
    utm_medium: "agent_recommendation",
    utm_campaign: `pregnancy_${tag}`,
    ref: AFFILIATE_TAG,
  });
  return `${url}${sep}${utm.toString()}`;
}

function entryToProduct(entry: CatalogEntry): EcommerceProduct {
  return {
    id: entry.id,
    name: entry.name,
    image: entry.image,
    price: entry.price,
    currency: entry.currency,
    nutrientHighlight: entry.nutrientHighlight,
    affiliateUrl: withAffiliate(entry.productUrl, entry.tag),
    platform: "hktvmall",
    tag: entry.tag,
  };
}

export const HKTVmallAdapter: EcommercePlatform = {
  id: "hktvmall",
  displayName: "HKTVmall",
  recommend(nutrient: NutrientKey, limit = 3): EcommerceProduct[] {
    const tag = nutrientToTag(nutrient);
    if (!tag) return [];
    const catalog = CATALOGS[tag];
    if (!catalog || catalog.length === 0) return [];
    return catalog.slice(0, limit).map(entryToProduct);
  },
};
