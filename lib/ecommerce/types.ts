/**
 * Shared types for the multi-platform e-commerce layer.
 *
 * MVP only implements HKTVmall (Hong Kong); other platforms are
 * documented in lib/ecommerce/adapter.ts and added later by writing a
 * new file under lib/ecommerce/platforms/ and a JSON catalog under
 * lib/ecommerce/catalogs/.
 */

import type { NutrientKey } from "../types";

/** Identifier for a third-party e-commerce platform. */
export type PlatformId =
  | "hktvmall"
  | "shopee"
  | "rakuten"
  | "coupang";

/** A nutrient an affiliate product is being recommended for. */
export type NutrientTag = "iron" | "folate" | "calcium" | "vitaminD" | "protein";

/** A single product card surfaced by the agent. */
export interface EcommerceProduct {
  id: string;
  name: string;
  /** Primary image URL (square / 1:1 preferred). */
  image: string;
  /** Price as a number; render with the platform's currency. */
  price: number;
  currency: string;
  /** Headline nutrient amount (e.g. "3.2mg iron") — already-formatted string. */
  nutrientHighlight: string;
  /** Affiliate URL the user clicks through to. */
  affiliateUrl: string;
  /** Which platform this product is hosted on. */
  platform: PlatformId;
  /** The nutrient gap this product is suggested for. */
  tag: NutrientTag;
}

/** Catalog entry from JSON before it's been wrapped with affiliate UTM. */
export interface CatalogEntry {
  id: string;
  name: string;
  image: string;
  price: number;
  currency: string;
  nutrientHighlight: string;
  productUrl: string;
  tag: NutrientTag;
}

export interface EcommercePlatform {
  id: PlatformId;
  /** Display name shown in "Powered by ..." footers. */
  displayName: string;
  /** Recommend up to `limit` products targeting the given nutrient. */
  recommend(nutrient: NutrientKey, limit?: number): EcommerceProduct[];
}

/** Map a NutrientKey to its catalog tag, or null if we don't curate for it. */
export function nutrientToTag(nutrient: NutrientKey): NutrientTag | null {
  switch (nutrient) {
    case "iron":
      return "iron";
    case "folate":
      return "folate";
    case "calcium":
      return "calcium";
    case "vitaminD":
      return "vitaminD";
    case "protein":
      return "protein";
    default:
      return null;
  }
}
