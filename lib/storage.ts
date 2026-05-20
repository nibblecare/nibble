"use client";

/**
 * localStorage-backed persistence layer.
 * Architected to be drop-in replaceable with Firebase Firestore later.
 */

import { PRO_ALLOWLIST } from "./constants";
import {
  claimReferralCredits,
  deriveReferralCode,
} from "./referrals";
import type {
  BabyProfile,
  FeedingEntry,
  FoodEntry,
  GrowthEntry,
  UsageDoc,
  UserProfile,
} from "./types";
import { todayISO } from "./utils";

/**
 * Generate a UUID v4. Uses crypto.randomUUID() in modern browsers;
 * falls back to a Math.random-based v4 for older runtimes. Acceptable for
 * client-side identifiers — collisions per device are practically zero.
 */
function uuid(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  // RFC4122-ish fallback
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const KEYS = {
  user: "nibble:user",
  foods: "nibble:foods",
  feedings: "nibble:feedings",
  growth: "nibble:growth",
  usage: "nibble:usage",
} as const;

const isClient = () => typeof window !== "undefined";

function read<T>(key: string, fallback: T): T {
  if (!isClient()) return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T): boolean {
  if (!isClient()) return false;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent("nibble:storage", { detail: { key } }));
    return true;
  } catch (err) {
    console.error("storage write failed", err);
    return false;
  }
}

// ===== User =====

/**
 * Legacy single-baby shape from before multi-profile support:
 *   { ...userFields, baby: { name, birthdate, sex, ... } }
 * We migrate to:
 *   { ...userFields, babies: [{ id, ...babyFields }], activeBabyId: id }
 */
type LegacyUserShape = Omit<UserProfile, "babies" | "activeBabyId"> & {
  baby?: Omit<BabyProfile, "id"> & { id?: string };
  babies?: BabyProfile[];
  activeBabyId?: string;
};

/**
 * Forward-migrate legacy localStorage shapes in-place. Idempotent — running
 * twice on already-migrated data is a no-op. Returns `{ user, changed }` so
 * callers can persist only when something actually changed.
 */
function migrateUserShape(raw: LegacyUserShape | null): {
  user: UserProfile | null;
  changed: boolean;
} {
  if (!raw) return { user: null, changed: false };
  // Already migrated.
  if (Array.isArray(raw.babies) && raw.activeBabyId) {
    return { user: raw as UserProfile, changed: false };
  }
  // Legacy: convert single `baby` to a 1-element `babies[]`.
  if (raw.baby) {
    const id = raw.baby.id || uuid();
    const migrated: UserProfile = {
      ...(raw as Omit<LegacyUserShape, "baby">),
      babies: [{ ...raw.baby, id }],
      activeBabyId: id,
    } as UserProfile;
    // Strip the old field so we don't keep stale data around.
    delete (migrated as unknown as { baby?: unknown }).baby;
    return { user: migrated, changed: true };
  }
  // No baby at all (very early signup state) — start with an empty array.
  return {
    user: { ...(raw as Omit<LegacyUserShape, "baby">), babies: [], activeBabyId: "" } as UserProfile,
    changed: true,
  };
}

/**
 * Backfill `babyId` onto food/feeding/growth entries that pre-date multi-profile.
 * Runs once after the user has been migrated to the new shape.
 */
function backfillBabyIdOnEntries(activeBabyId: string): boolean {
  if (!isClient() || !activeBabyId) return false;
  let changed = false;
  const foods = read<FoodEntry[]>(KEYS.foods, []);
  if (foods.some((f) => !f.babyId)) {
    write(
      KEYS.foods,
      foods.map((f) => (f.babyId ? f : { ...f, babyId: activeBabyId })),
    );
    changed = true;
  }
  const feedings = read<FeedingEntry[]>(KEYS.feedings, []);
  if (feedings.some((f) => !f.babyId)) {
    write(
      KEYS.feedings,
      feedings.map((f) => (f.babyId ? f : { ...f, babyId: activeBabyId })),
    );
    changed = true;
  }
  const growth = read<GrowthEntry[]>(KEYS.growth, []);
  if (growth.some((g) => !g.babyId)) {
    write(
      KEYS.growth,
      growth.map((g) => (g.babyId ? g : { ...g, babyId: activeBabyId })),
    );
    changed = true;
  }
  return changed;
}

export function getUser(): UserProfile | null {
  const raw = read<LegacyUserShape | null>(KEYS.user, null);
  const { user, changed } = migrateUserShape(raw);
  if (!user) return null;
  if (changed) {
    write(KEYS.user, user);
    if (user.activeBabyId) backfillBabyIdOnEntries(user.activeBabyId);
  }
  return user;
}

export function saveUser(user: UserProfile): void {
  // Ensure referral code is set
  const withCode: UserProfile = {
    ...user,
    referralCode: user.referralCode ?? deriveReferralCode(user.email),
    referralStats: user.referralStats ?? { invitedCount: 0, monthsEarned: 0 },
  };
  // Auto-promote allowlisted emails to Pro (lifetime)
  const finalUser = PRO_ALLOWLIST.has(withCode.email.toLowerCase().trim())
    ? { ...withCode, planType: "pro" as const, planExpiresAt: undefined }
    : withCode;
  write(KEYS.user, finalUser);
}

/**
 * On app load: re-check the allowlist, claim any pending referral credits,
 * and handle Pro expiry.
 * Returns the number of NEW referral credits claimed (for toast UI).
 */
export function ensurePlanFromAllowlist(): number {
  const user = getUser();
  if (!user) return 0;

  let updated = user;
  let changed = false;

  // 1. Allowlist promotion
  if (
    PRO_ALLOWLIST.has(updated.email.toLowerCase().trim()) &&
    updated.planType !== "pro"
  ) {
    updated = { ...updated, planType: "pro", planExpiresAt: undefined };
    changed = true;
  }

  // 2. Backfill referral code for existing users
  if (!updated.referralCode) {
    updated = { ...updated, referralCode: deriveReferralCode(updated.email) };
    changed = true;
  }
  if (!updated.referralStats) {
    updated = {
      ...updated,
      referralStats: { invitedCount: 0, monthsEarned: 0 },
    };
    changed = true;
  }

  // 3. Claim any pending referral credits
  const { newClaims, updatedUser } = claimReferralCredits(updated);
  if (newClaims > 0) {
    updated = updatedUser;
    changed = true;
  }

  // 4. Handle Pro expiry (referral-granted plans only — allowlist has no expiry)
  if (
    updated.planType === "pro" &&
    updated.planExpiresAt &&
    new Date(updated.planExpiresAt) <= new Date() &&
    !PRO_ALLOWLIST.has(updated.email.toLowerCase().trim())
  ) {
    updated = { ...updated, planType: "free", planExpiresAt: undefined };
    changed = true;
  }

  if (changed) write(KEYS.user, updated);
  return newClaims;
}

export function clearUser(): void {
  if (!isClient()) return;
  Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
  window.dispatchEvent(new CustomEvent("nibble:storage"));
}

// ===== Foods =====
export function getFoods(): FoodEntry[] {
  return read<FoodEntry[]>(KEYS.foods, []);
}

export function getFoodsByDate(date: string): FoodEntry[] {
  return getFoods().filter((f) => f.date === date);
}

export function getFoodsForLastNDays(days: number): FoodEntry[] {
  const all = getFoods();
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffISO = cutoff.toISOString().split("T")[0];
  return all.filter((f) => f.date >= cutoffISO);
}

export function addFood(entry: FoodEntry): boolean {
  const all = getFoods();
  all.push(entry);
  return write(KEYS.foods, all);
}

export function deleteFood(id: string): void {
  const all = getFoods().filter((f) => f.id !== id);
  write(KEYS.foods, all);
}

// ===== Feedings =====
export function getFeedings(): FeedingEntry[] {
  return read<FeedingEntry[]>(KEYS.feedings, []);
}

export function getFeedingsByDate(date: string): FeedingEntry[] {
  return getFeedings().filter((f) => f.date === date);
}

export function addFeeding(entry: FeedingEntry): void {
  const all = getFeedings();
  all.push(entry);
  write(KEYS.feedings, all);
}

export function deleteFeeding(id: string): void {
  const all = getFeedings().filter((f) => f.id !== id);
  write(KEYS.feedings, all);
}

// ===== Growth =====
export function getGrowthEntries(): GrowthEntry[] {
  return read<GrowthEntry[]>(KEYS.growth, []).sort(
    (a, b) =>
      new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime(),
  );
}

export function addGrowthEntry(entry: GrowthEntry): void {
  const all = getGrowthEntries();
  all.push(entry);
  write(KEYS.growth, all);
}

export function deleteGrowthEntry(id: string): void {
  const all = getGrowthEntries().filter((g) => g.id !== id);
  write(KEYS.growth, all);
}

// ===== Usage / Rate Limit =====
export function getUsage(date = todayISO()): UsageDoc {
  const all = read<Record<string, UsageDoc>>(KEYS.usage, {});
  return (
    all[date] ?? { date, scans: 0, aiSuggestionsRequested: 0 }
  );
}

export function incrementUsage(
  field: "scans" | "aiSuggestionsRequested",
  date = todayISO(),
): UsageDoc {
  const all = read<Record<string, UsageDoc>>(KEYS.usage, {});
  const current =
    all[date] ?? { date, scans: 0, aiSuggestionsRequested: 0 };
  current[field] += 1;
  all[date] = current;
  write(KEYS.usage, all);
  return current;
}

// ===== Plan =====
export function setPlan(planType: "free" | "plus" | "pro"): void {
  const user = getUser();
  if (!user) return;
  saveUser({ ...user, planType });
}

// ===== Profiles (multi-profile support) =====

/** Currently selected profile, or null if the user has none. */
export function getActiveBaby(): BabyProfile | null {
  const user = getUser();
  if (!user || user.babies.length === 0) return null;
  return (
    user.babies.find((b) => b.id === user.activeBabyId) ?? user.babies[0]
  );
}

export function setActiveBabyId(id: string): void {
  const user = getUser();
  if (!user) return;
  if (!user.babies.some((b) => b.id === id)) return;
  saveUser({ ...user, activeBabyId: id });
}

/** Append a new profile and switch to it. Caller must enforce tier limits. */
export function addBabyProfile(profile: Omit<BabyProfile, "id">): BabyProfile {
  const user = getUser();
  if (!user) throw new Error("No user");
  const newBaby: BabyProfile = { ...profile, id: uuid() };
  const next: UserProfile = {
    ...user,
    babies: [...user.babies, newBaby],
    activeBabyId: newBaby.id,
  };
  saveUser(next);
  return newBaby;
}

/**
 * "Baby has arrived" transition: convert an in-progress pregnancy profile
 * into a born baby. Crucially preserves the same profile.id so every
 * food / feeding / growth entry logged during pregnancy stays attached.
 *
 * Side effects:
 *   - babies[id]: isPregnancy=false, birthdate set, sex set, birthedAt
 *     timestamped, dueDate/lastMenstrualPeriod cleared (no longer relevant).
 *   - If birthWeightKg/birthLengthCm provided, inserts an initial
 *     growth_entries row dated to the birth.
 *   - Sets a one-shot localStorage flag so the dashboard can show a
 *     celebratory splash on next load.
 *
 * Returns the updated profile so the caller can re-render immediately.
 */
export function transitionPregnancyToBaby(
  id: string,
  data: {
    birthdate: string;
    sex: BabyProfile["sex"];
    birthWeightKg?: number;
    birthLengthCm?: number;
  },
): BabyProfile | null {
  const user = getUser();
  if (!user) return null;
  const existing = user.babies.find((b) => b.id === id);
  if (!existing) return null;

  const updated: BabyProfile = {
    ...existing,
    isPregnancy: false,
    birthdate: data.birthdate,
    sex: data.sex,
    birthedAt: new Date().toISOString(),
    // Clear pregnancy-only fields so they don't dangle on a born baby.
    dueDate: undefined,
    lastMenstrualPeriod: undefined,
  };

  saveUser({
    ...user,
    babies: user.babies.map((b) => (b.id === id ? updated : b)),
    activeBabyId: id, // make the newborn the active profile
  });

  // Insert an initial growth measurement if weight/length supplied.
  if (data.birthWeightKg !== undefined || data.birthLengthCm !== undefined) {
    const measuredAt = `${data.birthdate}T00:00:00.000Z`;
    const entry: GrowthEntry = {
      id: uuid(),
      babyId: id,
      measuredAt,
      weightKg: data.birthWeightKg,
      heightCm: data.birthLengthCm,
    };
    addGrowthEntry(entry);
  }

  // One-shot splash flag for the dashboard.
  if (isClient()) {
    try {
      localStorage.setItem(`nibble:birth-celebrated:${id}`, "0");
    } catch {
      /* ignore quota errors */
    }
  }

  return updated;
}

/** Replace a profile in place by id. */
export function updateBabyProfile(updated: BabyProfile): void {
  const user = getUser();
  if (!user) return;
  saveUser({
    ...user,
    babies: user.babies.map((b) => (b.id === updated.id ? updated : b)),
  });
}

/**
 * Remove a profile and its associated foods / feedings / growth entries.
 * If the active profile was removed, select the first remaining as active.
 */
export function deleteBabyProfile(id: string): void {
  const user = getUser();
  if (!user) return;
  if (user.babies.length <= 1) return; // never delete the last profile
  const remaining = user.babies.filter((b) => b.id !== id);
  const newActiveId =
    user.activeBabyId === id ? remaining[0].id : user.activeBabyId;
  saveUser({ ...user, babies: remaining, activeBabyId: newActiveId });
  // Clean up entries scoped to the deleted profile.
  write(
    KEYS.foods,
    read<FoodEntry[]>(KEYS.foods, []).filter((f) => f.babyId !== id),
  );
  write(
    KEYS.feedings,
    read<FeedingEntry[]>(KEYS.feedings, []).filter((f) => f.babyId !== id),
  );
  write(
    KEYS.growth,
    read<GrowthEntry[]>(KEYS.growth, []).filter((g) => g.babyId !== id),
  );
}

// ===== Demo seed data (optional, for first-time visit) =====
export function hasSeedData(): boolean {
  return getFoods().length > 0;
}
