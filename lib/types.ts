export type PlanType = "free" | "plus" | "pro";

/** Free users get a taste of AI chat before hitting the upgrade nudge. */
export const FREE_DAILY_CHAT_LIMIT = 10;
/**
 * Legacy export kept so existing imports compile. Plus + Pro are both
 * unlimited now — branch on tier directly in new code instead of comparing
 * a usage count to this constant.
 */
export const PLUS_DAILY_CHAT_LIMIT = Infinity;

/** Tier ordering for "is tier X allowed where Y is required" checks. */
export const TIER_RANK: Record<PlanType, number> = {
  free: 0,
  plus: 1,
  pro: 2,
};

export function hasTierAccess(userTier: PlanType, required: PlanType): boolean {
  return TIER_RANK[userTier] >= TIER_RANK[required];
}

/** Maximum number of baby/pregnancy profiles a user can track at once, per tier. */
export const PROFILE_LIMITS: Record<PlanType, number> = {
  free: 1,
  plus: 4,
  pro: Infinity,
};

/** True if a user on `tier` is allowed to add another profile given current count. */
export function canAddProfile(tier: PlanType, currentCount: number): boolean {
  return currentCount < PROFILE_LIMITS[tier];
}

export type AgeRange =
  | "0-6m"
  | "6-12m"
  | "1-3y"
  | "3-5y"
  | "5-8y";

export type MealCategory = "breakfast" | "lunch" | "dinner" | "snack";

export type FoodSource = "usda" | "curated" | "snap-scan" | "manual";

export type FeedingType =
  | "breast-left"
  | "breast-right"
  | "breast-both"
  | "formula"
  | "pumped";

export interface NutrientTotals {
  calories: number;
  protein: number;       // g
  carbs: number;         // g
  fat: number;           // g
  fiber: number;         // g
  water: number;         // ml
  vitaminA: number;      // mcg
  vitaminC: number;      // mg
  vitaminD: number;      // mcg
  vitaminB6: number;     // mg  — WHO problem nutrient (6-23m)
  vitaminB12: number;    // mcg
  riboflavin: number;    // mg  — WHO problem nutrient (6-23m)
  folate: number;        // mcg — WHO problem nutrient
  iron: number;          // mg  — WHO #1 priority
  zinc: number;          // mg  — WHO priority
  calcium: number;       // mg  — WHO priority
}

export type NutrientKey = keyof NutrientTotals;

export interface NutrientGoals extends NutrientTotals {}

export type PregnancyTrimester = 1 | 2 | 3;

export interface BabyProfile {
  /** Stable id across localStorage + Supabase. Generated client-side as a UUID. */
  id: string;
  name: string;
  /**
   * ISO date. Empty string ("") while in pregnancy mode (baby not born
   * yet). Use `hasPregnancyData()` to narrow on this safely.
   */
  birthdate: string;
  sex: "male" | "female" | "unspecified";
  allergies: string[];
  dietaryRestrictions: string[];

  // ───── Pregnancy-mode fields (optional; set when isPregnancy = true) ─────
  /** True if this profile tracks a pregnancy that hasn't reached birth. */
  isPregnancy?: boolean;
  /** Expected due date (ISO YYYY-MM-DD). Required if isPregnancy=true. */
  dueDate?: string;
  /** Last menstrual period (ISO YYYY-MM-DD). Optional alternative to dueDate. */
  lastMenstrualPeriod?: string;
  /** ISO timestamp when the pregnancy transitioned to a born baby. */
  birthedAt?: string;
}

/** True iff this profile is in pregnancy mode and has enough info to compute gestational age. */
export function hasPregnancyData(b: BabyProfile | null | undefined): b is BabyProfile & {
  isPregnancy: true;
} {
  if (!b || !b.isPregnancy) return false;
  return Boolean(b.dueDate) || Boolean(b.lastMenstrualPeriod);
}

export interface ReferralStats {
  invitedCount: number;
  monthsEarned: number;
}

/**
 * Region code used by the proactive pregnancy agent to pick the right
 * e-commerce platform when recommending products. "unknown" means we
 * have no signal (or the user is in a region we don't support yet) —
 * the agent still runs nutrition analysis but skips product cards.
 */
export type Region = "hk" | "tw" | "sg" | "my" | "th" | "jp" | "kr" | "unknown";

export interface UserProfile {
  email: string;
  displayName?: string;
  createdAt: string;
  planType: PlanType;
  /** ISO date when Pro expires (if earned via referrals). Omit = lifetime (e.g. allowlist or paid). */
  planExpiresAt?: string;
  acceptedDisclaimer: boolean;
  timezone: string;
  unitSystem: "metric" | "imperial";
  /** Region for e-commerce recommendations. Set during onboarding or in settings. */
  region?: Region;
  /**
   * All profiles tracked by this account. Free users have at most 1; Plus
   * users up to 4; Pro unlimited. The currently-selected profile is
   * identified by `activeBabyId` and read via `useActiveBaby()`.
   */
  babies: BabyProfile[];
  /** id of the currently-selected profile in `babies`. */
  activeBabyId: string;
  customGoals?: Partial<NutrientGoals>;
  /** Unique short code for this user's referral link. */
  referralCode?: string;
  /** Referral code that brought this user here, if any. */
  referredBy?: string;
  /** Lifetime referral stats. */
  referralStats?: ReferralStats;
  /** A referral code this user has already redeemed (one-time). */
  redeemedReferralCode?: string;
}

export interface FoodEntry {
  id: string;
  /** Profile this meal was logged for. Backfilled to activeBabyId on first read for legacy data. */
  babyId: string;
  date: string;          // YYYY-MM-DD (user TZ)
  loggedAt: string;      // ISO timestamp
  name: string;
  brand?: string;
  source: FoodSource;
  usdaFdcId?: string;
  imageUrl?: string;
  portionGrams: number;
  portionLabel: string;  // e.g. "1 jar (113g)"
  nutrition: NutrientTotals;
  category?: MealCategory;
  allergenTags: string[];
  chokingHazardForUnder?: number; // age months threshold
}

export interface FeedingEntry {
  id: string;
  babyId: string;
  type: FeedingType;
  durationMinutes?: number;
  ounces?: number;
  loggedAt: string;
  date: string;
}

export interface GrowthEntry {
  id: string;
  babyId: string;
  measuredAt: string;
  weightKg?: number;
  heightCm?: number;
  headCircumferenceCm?: number;
}

export interface UsageDoc {
  date: string;
  scans: number;
  aiSuggestionsRequested: number;
}

/**
 * Per-user preferences for the daily proactive nutrition agent.
 * Plus+ tier only. Created lazily on first opt-in.
 */
export interface NotificationPreference {
  userId: string;
  dailyCheckEnabled: boolean;
  /** Hour 0-23 in UTC. Default 0 (== 8 AM HK). */
  checkTimeUtc: number;
  /** Nutrients the agent prioritizes when picking what to alert on. */
  nutrientPriorities: NutrientKey[];
  /** Alert only when a tracked nutrient is below this % of target. 50-100. */
  alertThreshold: number;
  /** Last date a notification was actually sent (YYYY-MM-DD). De-dup guard. */
  lastNotificationDate?: string;
}

export interface FoodSearchResult {
  id: string;
  name: string;
  brand?: string;
  source: FoodSource;
  usdaFdcId?: string;
  defaultPortionGrams: number;
  defaultPortionLabel: string;
  nutritionPer100g: NutrientTotals;
  allergenTags: string[];
  chokingHazardForUnder?: number;
  ageAppropriate: { min: number; max?: number }; // months
}
