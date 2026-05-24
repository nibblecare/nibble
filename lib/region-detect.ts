/**
 * Region detection for the proactive nutrition agent.
 *
 * Three-tier fallback:
 *   1. Explicit user setting (profile.region)
 *   2. IP geolocation (Vercel-injected request.geo.country, server-only)
 *   3. Browser timezone (Intl.DateTimeFormat().resolvedOptions().timeZone)
 *
 * Returns "unknown" when none of those resolve to a supported market.
 * The dashboard still renders nutrition advice for "unknown" — it
 * just skips the e-commerce product cards.
 */

import type { Region } from "./types";

const COUNTRY_TO_REGION: Record<string, Region> = {
  HK: "hk",
  TW: "tw",
  SG: "sg",
  MY: "my",
  TH: "th",
  JP: "jp",
  KR: "kr",
};

const TIMEZONE_TO_REGION: Record<string, Region> = {
  "Asia/Hong_Kong": "hk",
  "Asia/Taipei": "tw",
  "Asia/Singapore": "sg",
  "Asia/Kuala_Lumpur": "my",
  "Asia/Bangkok": "th",
  "Asia/Tokyo": "jp",
  "Asia/Seoul": "kr",
};

export interface RegionInput {
  region?: Region;
}

export function detectRegion(
  user: RegionInput,
  browserTimezone?: string | null,
  ipCountry?: string | null,
): Region {
  if (user.region) return user.region;

  if (ipCountry) {
    const upper = ipCountry.toUpperCase();
    if (COUNTRY_TO_REGION[upper]) return COUNTRY_TO_REGION[upper];
  }

  if (browserTimezone && TIMEZONE_TO_REGION[browserTimezone]) {
    return TIMEZONE_TO_REGION[browserTimezone];
  }

  return "unknown";
}

export const REGION_LABEL: Record<Region, string> = {
  hk: "Hong Kong",
  tw: "Taiwan",
  sg: "Singapore",
  my: "Malaysia",
  th: "Thailand",
  jp: "Japan",
  kr: "South Korea",
  unknown: "Other",
};
