"use client";

import type { BabyProfile, UserProfile } from "./types";

/**
 * Family invite link encoding.
 *
 * In production: a server-issued short code maps to a Firestore "family" doc
 * that both parents share. Co-parents see the same food log in real time.
 *
 * For this demo: we encode the inviter's baby profile and plan directly into
 * the link as a base64url payload. The recipient accepts the invite and
 * adopts the same baby profile locally. Food logs are still per-device until
 * a backend is wired in.
 */

export interface InvitePayload {
  v: 1;
  inviterName: string;
  email: string;
  planType: "free" | "plus" | "pro";
  timezone: string;
  unitSystem: "metric" | "imperial";
  baby: BabyProfile;
  customGoals?: UserProfile["customGoals"];
  issuedAt: number;
}

function toBase64Url(json: string): string {
  if (typeof window === "undefined") return "";
  const b64 = btoa(unescape(encodeURIComponent(json)));
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(token: string): string {
  let b64 = token.replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) b64 += "=";
  if (typeof window === "undefined") return "";
  return decodeURIComponent(escape(atob(b64)));
}

export function createInviteToken(user: UserProfile): string {
  // Share the active profile only — invites are scoped to one baby at a time.
  const active =
    user.babies.find((b) => b.id === user.activeBabyId) ?? user.babies[0];
  if (!active) throw new Error("Cannot create invite: no active profile");
  const payload: InvitePayload = {
    v: 1,
    inviterName: user.displayName ?? user.email,
    email: user.email,
    planType: user.planType,
    timezone: user.timezone,
    unitSystem: user.unitSystem,
    baby: active,
    customGoals: user.customGoals,
    issuedAt: Date.now(),
  };
  return toBase64Url(JSON.stringify(payload));
}

export function decodeInviteToken(token: string): InvitePayload | null {
  try {
    const json = fromBase64Url(token);
    const parsed = JSON.parse(json) as InvitePayload;
    if (parsed.v !== 1 || !parsed.baby) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function buildInviteUrl(token: string): string {
  if (typeof window === "undefined") return "";
  const origin = window.location.origin;
  return `${origin}/join?d=${token}`;
}

export function buildWhatsAppShareUrl(
  inviteUrl: string,
  babyName: string,
  inviterName: string,
): string {
  const text = `${inviterName} invited you to co-parent ${babyName || "your baby"}'s nutrition on Nibble 🍼\n\nTap to join:\n${inviteUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildSmsShareUrl(
  inviteUrl: string,
  babyName: string,
  inviterName: string,
): string {
  const text = `${inviterName} invited you to co-parent ${babyName || "your baby"}'s nutrition on Nibble. Join here: ${inviteUrl}`;
  return `sms:?&body=${encodeURIComponent(text)}`;
}

export function buildEmailShareUrl(
  inviteUrl: string,
  babyName: string,
  inviterName: string,
): string {
  const subject = `Join me on Nibble for ${babyName || "our baby"}`;
  const body = `Hi!\n\n${inviterName} invited you to co-parent ${babyName || "your baby"}'s nutrition on Nibble.\n\nTap this link to join:\n${inviteUrl}\n\nNibble is a free baby nutrition tracker. We can track meals, growth, and weekly progress together.`;
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
