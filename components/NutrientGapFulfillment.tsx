"use client";

/**
 * NutrientGapFulfillment
 *
 * Region-aware "Recommended foods" carousel shown beneath a nutrition
 * gap. Picks the top gap, looks it up in the region's catalog, and
 * renders affiliate product cards. Tracks click-through via PostHog.
 *
 * For users in a region we don't support yet, shows a small "coming
 * soon" note instead of staying silent.
 */

import { ShoppingBag } from "lucide-react";
import type { NutrientKey, Region } from "@/lib/types";
import { recommendProducts, getPlatformForRegion } from "@/lib/ecommerce/adapter";
import type { EcommerceProduct } from "@/lib/ecommerce/types";
import { track } from "@/lib/analytics";

export interface RecommendedGap {
  nutrient: NutrientKey;
  label: string;
  priority: "critical" | "high" | "medium";
}

interface Props {
  gaps: RecommendedGap[];
  region: Region;
}

export function NutrientGapFulfillment({ gaps, region }: Props) {
  if (gaps.length === 0) return null;
  const top = gaps[0]!;

  const platform = getPlatformForRegion(region);
  // Pick the first gap we actually have a catalog for, so we don't
  // hide the section just because the #1 gap (e.g. fiber) isn't in
  // our curated list.
  let products: EcommerceProduct[] = [];
  let nutrientUsed = top;
  if (platform) {
    for (const g of gaps) {
      const found = platform.recommend(g.nutrient, 3);
      if (found.length > 0) {
        products = found;
        nutrientUsed = g;
        break;
      }
    }
  }

  if (!platform) {
    return (
      <div className="mt-4 rounded-2xl border border-dashed border-stone-200 bg-stone-50/60 p-3 text-xs text-stone-500">
        Shopping recommendations aren&apos;t available in your region yet —
        coming soon.
      </div>
    );
  }

  if (products.length === 0) {
    // Region supported but no curated catalog for this nutrient.
    return null;
  }

  function handleClick(product: EcommerceProduct) {
    track("affiliate_click", {
      platform: product.platform,
      product_id: product.id,
      nutrient: product.tag,
      region,
    });
  }

  return (
    <div className="mt-5 border-t border-stone-100 pt-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
          Boost your {nutrientUsed.label.toLowerCase()}
        </p>
        <p className="text-[10px] uppercase tracking-wider text-stone-400">
          via {platform.displayName}
        </p>
      </div>
      <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
        {products.map((product) => (
          <a
            key={product.id}
            href={product.affiliateUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => handleClick(product)}
            className="group flex w-40 flex-shrink-0 flex-col rounded-2xl bg-cream-50 p-3 ring-1 ring-stone-100 transition hover:ring-stone-200 active:scale-[0.98]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={product.image}
              alt={product.name}
              className="aspect-square w-full rounded-xl object-cover"
              loading="lazy"
            />
            <p className="mt-2 line-clamp-2 text-xs font-medium text-stone-800">
              {product.name}
            </p>
            <p className="mt-1 text-[10px] text-stone-500">
              {product.nutrientHighlight}
            </p>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-900">
                {product.currency} ${product.price.toFixed(2)}
              </span>
              <ShoppingBag
                size={14}
                className="text-stone-400 transition group-hover:text-stone-700"
              />
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
