/**
 * POST /api/stripe/checkout
 *
 * Body: { tier: "plus" | "pro", interval: "monthly" | "annual" }
 * Auth: required (Supabase session cookie)
 *
 * Creates a Stripe Checkout Session and returns the redirect URL.
 * The client navigates the user to that URL to enter payment.
 */

import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import {
  createCheckoutSession,
  getPriceId,
  isStripeConfigured,
  type BillingInterval,
  type PaidTier,
} from "@/lib/stripe";

export async function POST(req: Request) {
  if (!isStripeConfigured) {
    return NextResponse.json(
      { ok: false, error: "stripe_not_configured" },
      { status: 503 },
    );
  }

  // 1. Verify the caller is signed in
  let userId: string;
  let userEmail: string;
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !user.email) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    userId = user.id;
    userEmail = user.email;
  } catch {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  // 2. Validate tier + interval
  const body = await req.json().catch(() => ({}));
  const tier = body?.tier as string | undefined;
  // Back-compat: accept `plan` ("monthly"|"annual") if `interval` not given.
  const interval = (body?.interval ?? body?.plan) as string | undefined;

  if (tier !== "plus" && tier !== "pro") {
    return NextResponse.json(
      { ok: false, error: "invalid_tier" },
      { status: 400 },
    );
  }
  if (interval !== "monthly" && interval !== "annual") {
    return NextResponse.json(
      { ok: false, error: "invalid_interval" },
      { status: 400 },
    );
  }

  const priceId = getPriceId(tier as PaidTier, interval as BillingInterval);
  if (!priceId) {
    return NextResponse.json(
      { ok: false, error: "price_not_configured" },
      { status: 500 },
    );
  }

  // 3. Build redirect URLs
  const origin =
    req.headers.get("origin") ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000";

  try {
    const session = await createCheckoutSession({
      customerEmail: userEmail,
      priceId,
      // Stripe substitutes {CHECKOUT_SESSION_ID} server-side.
      successUrl: `${origin}/thank-you?session_id={CHECKOUT_SESSION_ID}&tier=${tier}`,
      cancelUrl: `${origin}/settings`,
      clientReferenceId: userId,
    });
    return NextResponse.json({ ok: true, url: session.url });
  } catch (e) {
    console.error("[stripe-checkout]", e);
    return NextResponse.json(
      { ok: false, error: "stripe_error" },
      { status: 500 },
    );
  }
}
