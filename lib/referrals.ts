"use client";

import type { UserProfile } from "./types";

/**
 * Referral program: invite a new user → earn 1 month of Pro.
 *
 * In production: server-issued codes, server-side credit application via
 * webhook on inviter's account. Codes survive across devices.
 *
 * For this demo: codes are deterministically derived from the inviter's email
 * (so the same user always has the same code). When a new user signs up with
 * ?ref=CODE, we record a pending credit in localStorage keyed by that code.
 * When the referrer next opens the app, AppShell auto-claims pending credits
 * and extends their Pro expiry by 30 days per referral.
 */

export const REWARD_DAYS_PER_REFERRAL = 30;

const PENDING_KEY = "nibble:pending_referrals";
const CLAIMED_KEY = "nibble:claimed_referrals"; // dedupe set, per-browser

interface PendingReferral {
  code: string; // inviter's referral code
  newUserEmail: string;
  claimed: boolean;
  id: string; // unique signup id, for idempotent claim
  signedUpAt: string;
}

// ===== Code generation =====

/** Deterministic short code from an email — same email always yields same code. */
export function deriveReferralCode(email: string): string {
  const normalized = email.trim().toLowerCase();
  let hash = 5381;
  for (let i = 0; i < normalized.length; i++) {
    hash = ((hash << 5) + hash + normalized.charCodeAt(i)) | 0;
  }
  // Map to base36 short code, padded
  const positive = Math.abs(hash).toString(36).toUpperCase();
  return positive.padStart(6, "0").slice(0, 7);
}

export function ensureReferralCode(user: UserProfile): UserProfile {
  if (user.referralCode) return user;
  return { ...user, referralCode: deriveReferralCode(user.email) };
}

// ===== Link builders =====

export function buildReferralUrl(code: string): string {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}/signup?ref=${code}`;
}

export function buildReferralWhatsAppUrl(
  inviteUrl: string,
  inviterName: string,
): string {
  const text = `${inviterName} thinks you'd love Nibble 🍼 — the AI-powered baby nutrition tracker. Sign up with my link and we both get a free month of Pro:\n\n${inviteUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildReferralSmsUrl(
  inviteUrl: string,
  inviterName: string,
): string {
  const text = `${inviterName} invited you to Nibble — the AI baby nutrition tracker. Sign up with my link: ${inviteUrl}`;
  return `sms:?&body=${encodeURIComponent(text)}`;
}

export function buildReferralEmailUrl(
  inviteUrl: string,
  inviterName: string,
): string {
  const subject = `${inviterName} invited you to Nibble`;
  const body = `Hi!\n\n${inviterName} thinks you'd love Nibble — the AI-powered baby nutrition tracker. It tracks meals, growth, allergens, and gives daily nutrient progress.\n\nSign up with this link and we both get a free month of Pro:\n${inviteUrl}\n\nNibble is free to start.`;
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

// ===== Pending referral persistence =====

function readPending(): PendingReferral[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    return raw ? (JSON.parse(raw) as PendingReferral[]) : [];
  } catch {
    return [];
  }
}

function writePending(items: PendingReferral[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(PENDING_KEY, JSON.stringify(items));
}

function readClaimedIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(CLAIMED_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function writeClaimedIds(set: Set<string>): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(CLAIMED_KEY, JSON.stringify([...set]));
}

/** Record a successful signup that used a referral code. */
export function recordPendingReferral(
  code: string,
  newUserEmail: string,
): void {
  const all = readPending();
  all.push({
    code,
    newUserEmail,
    claimed: false,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    signedUpAt: new Date().toISOString(),
  });
  writePending(all);
}

/**
 * Claim any pending referral credits for this user's code.
 * Returns the number of NEW referrals claimed (each = 30 Pro days).
 * Idempotent: previously-claimed referrals are skipped.
 */
export function claimReferralCredits(user: UserProfile): {
  newClaims: number;
  updatedUser: UserProfile;
} {
  if (!user.referralCode) {
    return { newClaims: 0, updatedUser: user };
  }
  const all = readPending();
  const claimed = readClaimedIds();
  const matching = all.filter(
    (p) => p.code === user.referralCode && !claimed.has(p.id),
  );
  if (matching.length === 0) {
    return { newClaims: 0, updatedUser: user };
  }

  // Mark claimed
  for (const m of matching) claimed.add(m.id);
  writeClaimedIds(claimed);

  // Apply Pro extension
  const now = new Date();
  const startFrom =
    user.planExpiresAt && new Date(user.planExpiresAt) > now
      ? new Date(user.planExpiresAt)
      : now;
  const addedMs =
    matching.length * REWARD_DAYS_PER_REFERRAL * 24 * 60 * 60 * 1000;
  const newExpiry = new Date(startFrom.getTime() + addedMs);

  const prevStats = user.referralStats ?? { invitedCount: 0, monthsEarned: 0 };

  const updatedUser: UserProfile = {
    ...user,
    planType: "pro",
    planExpiresAt: newExpiry.toISOString(),
    referralStats: {
      invitedCount: prevStats.invitedCount + matching.length,
      monthsEarned: prevStats.monthsEarned + matching.length,
    },
  };

  return { newClaims: matching.length, updatedUser };
}

/** Has this user's Pro expired via referrals? Allowlisted/paid users never expire. */
export function isReferralProActive(user: UserProfile): boolean {
  if (!user.planExpiresAt) return user.planType === "pro";
  return new Date(user.planExpiresAt) > new Date();
}

export function daysUntilProExpires(user: UserProfile): number | null {
  if (!user.planExpiresAt) return null;
  const ms = new Date(user.planExpiresAt).getTime() - Date.now();
  if (ms <= 0) return 0;
  return Math.ceil(ms / (24 * 60 * 60 * 1000));
}

// ===== Redemption (for the person who enters the code) =====

export type RedeemError =
  | "EMPTY"
  | "INVALID_FORMAT"
  | "OWN_CODE"
  | "ALREADY_REDEEMED";

export interface RedeemResult {
  ok: boolean;
  error?: RedeemError;
  updatedUser?: UserProfile;
  /** Days of Pro awarded to the redeemer. */
  daysAwarded?: number;
}

export function normalizeCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/**
 * Redeem a referral code as the *current* user — grants them 30 days of Pro
 * (one-time per user). Also records a pending credit for the code owner so
 * they get rewarded when they next open the app.
 */
export function redeemReferralCode(
  rawCode: string,
  currentUser: UserProfile,
): RedeemResult {
  const code = normalizeCode(rawCode);
  if (!code) return { ok: false, error: "EMPTY" };
  if (code.length < 4 || code.length > 10) {
    return { ok: false, error: "INVALID_FORMAT" };
  }

  const myCode = currentUser.referralCode ?? deriveReferralCode(currentUser.email);
  if (code === myCode) return { ok: false, error: "OWN_CODE" };

  if (currentUser.redeemedReferralCode) {
    return { ok: false, error: "ALREADY_REDEEMED" };
  }

  // Grant 30 days Pro to the redeemer
  const now = new Date();
  const startFrom =
    currentUser.planExpiresAt && new Date(currentUser.planExpiresAt) > now
      ? new Date(currentUser.planExpiresAt)
      : now;
  const days = REWARD_DAYS_PER_REFERRAL;
  const newExpiry = new Date(startFrom.getTime() + days * 86400000);

  const updatedUser: UserProfile = {
    ...currentUser,
    planType: "pro",
    planExpiresAt: newExpiry.toISOString(),
    redeemedReferralCode: code,
    referredBy: currentUser.referredBy ?? code,
  };

  // Record pending credit for the code owner
  recordPendingReferral(code, currentUser.email);

  return { ok: true, daysAwarded: days, updatedUser };
}

export function redeemErrorMessage(err: RedeemError): string {
  switch (err) {
    case "EMPTY":
      return "Enter a referral code.";
    case "INVALID_FORMAT":
      return "That code doesn't look right. Codes are 6–7 characters.";
    case "OWN_CODE":
      return "You can't redeem your own code 🙃";
    case "ALREADY_REDEEMED":
      return "You've already redeemed a code — only one per account.";
  }
}
