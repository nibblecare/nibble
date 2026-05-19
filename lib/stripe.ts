/**
 * Stripe server-side client + helpers.
 *
 * SERVER ONLY. Never import this file from a client component — it
 * references STRIPE_SECRET_KEY which must stay private.
 */

import Stripe from "stripe";
import type { PlanType } from "./types";

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;

export const isStripeConfigured = Boolean(STRIPE_SECRET_KEY);

export const stripe = STRIPE_SECRET_KEY
  ? new Stripe(STRIPE_SECRET_KEY, { apiVersion: "2026-04-22.dahlia" })
  : null;

export type PaidTier = "plus" | "pro";
export type BillingInterval = "monthly" | "annual";

/**
 * Map (tier, interval) → Stripe price ID from env.
 * Returns null when the matching env var is missing.
 */
export function getPriceId(tier: PaidTier, interval: BillingInterval): string | null {
  const env = process.env;
  if (tier === "plus") {
    return (
      (interval === "annual" ? env.STRIPE_PRICE_PLUS_ANNUAL : env.STRIPE_PRICE_PLUS_MONTHLY) ??
      null
    );
  }
  return (
    (interval === "annual" ? env.STRIPE_PRICE_PRO_ANNUAL : env.STRIPE_PRICE_PRO_MONTHLY) ??
    null
  );
}

/**
 * Reverse map a Stripe price ID → tier. Used by the webhook handler
 * to know whether the user just bought Plus or Pro.
 * Returns "free" if the price ID doesn't match any configured tier.
 */
export function tierForPriceId(priceId: string | null | undefined): PlanType {
  if (!priceId) return "free";
  const env = process.env;
  if (priceId === env.STRIPE_PRICE_PRO_MONTHLY || priceId === env.STRIPE_PRICE_PRO_ANNUAL) {
    return "pro";
  }
  if (priceId === env.STRIPE_PRICE_PLUS_MONTHLY || priceId === env.STRIPE_PRICE_PLUS_ANNUAL) {
    return "plus";
  }
  return "free";
}

export interface CheckoutInput {
  customerEmail: string;
  priceId: string;
  successUrl: string;
  cancelUrl: string;
  /** Pass through so the webhook can correlate a session to a Supabase user. */
  clientReferenceId: string;
}

export async function createCheckoutSession(input: CheckoutInput) {
  if (!stripe) throw new Error("Stripe not configured");
  return stripe.checkout.sessions.create({
    mode: "subscription",
    customer_email: input.customerEmail,
    client_reference_id: input.clientReferenceId,
    line_items: [{ price: input.priceId, quantity: 1 }],
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    allow_promotion_codes: true,
  });
}

/**
 * Verify a Stripe webhook signature and return the parsed event.
 * Throws if signature invalid — caller should return 400 in that case.
 */
export function verifyWebhookEvent(rawBody: string, signature: string) {
  if (!stripe) throw new Error("Stripe not configured");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) throw new Error("STRIPE_WEBHOOK_SECRET not set");
  return stripe.webhooks.constructEvent(rawBody, signature, secret);
}
