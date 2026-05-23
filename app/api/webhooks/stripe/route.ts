/**
 * POST /api/webhooks/stripe
 *
 * Stripe sends subscription events here. We verify the signature, then
 * sync the user's plan_type in Supabase using the service-role client
 * (bypasses RLS — needed because there's no user session on a webhook).
 *
 * Events handled:
 *   - checkout.session.completed         → set tier from purchased price
 *   - customer.subscription.created      → set tier from active price
 *   - customer.subscription.updated      → reflect status / price changes
 *   - customer.subscription.deleted      → downgrade to free
 */

import { NextResponse } from "next/server";
import type Stripe from "stripe";
import {
  isStripeConfigured,
  stripe,
  tierForPriceId,
  verifyWebhookEvent,
} from "@/lib/stripe";
import { createServiceRoleSupabase } from "@/lib/supabase/server";
import { onTierChanged } from "@/lib/email";
import { captureServerEvent } from "@/lib/posthog-server";

// Stripe requires the raw body for signature verification — disable parsing.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isStripeConfigured) {
    return NextResponse.json({ ok: false, error: "not_configured" }, { status: 503 });
  }
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ ok: false, error: "missing_signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  const rawBody = await req.text();
  try {
    event = verifyWebhookEvent(rawBody, signature);
  } catch (e) {
    console.error("[stripe-webhook] signature verification failed", e);
    return NextResponse.json({ ok: false, error: "invalid_signature" }, { status: 400 });
  }

  const supabase = createServiceRoleSupabase();

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.client_reference_id;
        const customerId =
          typeof session.customer === "string" ? session.customer : null;
        const subscriptionId =
          typeof session.subscription === "string" ? session.subscription : null;

        // Pull the active subscription so we know which price was purchased.
        let tier: "plus" | "pro" | "free" = "free";
        let priceId: string | null = null;
        let interval: "monthly" | "annual" | null = null;
        if (subscriptionId && stripe) {
          try {
            const sub = await stripe.subscriptions.retrieve(subscriptionId);
            priceId = sub.items.data[0]?.price.id ?? null;
            tier = tierForPriceId(priceId) as "plus" | "pro" | "free";
            const recurring = sub.items.data[0]?.price.recurring;
            interval = recurring?.interval === "year" ? "annual" : "monthly";
          } catch (e) {
            console.error("[stripe-webhook] sub retrieve failed", e);
          }
        }

        if (userId) {
          await supabase
            .from("profiles")
            .update({
              plan_type: tier,
              stripe_customer_id: customerId,
              stripe_subscription_id: subscriptionId,
              stripe_price_id: priceId,
              updated_at: new Date().toISOString(),
            })
            .eq("id", userId);

          // Sync to Loops audience + fire upgrade event for drip campaigns.
          if (session.customer_details?.email && tier !== "free") {
            await onTierChanged(session.customer_details.email, tier).catch(
              (e) => console.error("[stripe-webhook] loops sync failed", e),
            );
            await captureServerEvent(
              session.customer_details.email,
              "subscribed",
              { tier, source: "stripe_checkout" },
            ).catch((e) =>
              console.error("[stripe-webhook] posthog capture failed", e),
            );
          }
        }

        // Audit row in `payments`. Idempotent via UNIQUE(stripe_event_id).
        if (tier !== "free") {
          await supabase
            .from("payments")
            .upsert(
              {
                stripe_event_id: event.id,
                stripe_session_id: session.id,
                stripe_subscription_id: subscriptionId,
                stripe_customer_id: customerId,
                stripe_price_id: priceId,
                user_id: userId,
                email: session.customer_details?.email ?? null,
                tier,
                interval,
                amount_cents: session.amount_total ?? 0,
                currency: session.currency ?? "usd",
                event_type: "checkout.session.completed",
              },
              { onConflict: "stripe_event_id", ignoreDuplicates: true },
            )
            .then(({ error }) => {
              if (error) console.error("[stripe-webhook] payments insert failed", error);
            });
        }
        break;
      }

      // Subscription renewals come through invoice.paid. We use
      // billing_reason to skip the initial invoice (already captured by
      // checkout.session.completed above).
      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        const billingReason = invoice.billing_reason;
        // Skip the very first invoice — checkout.session.completed already
        // wrote that row. We only want renewals here.
        if (billingReason !== "subscription_cycle" && billingReason !== "subscription_update") {
          break;
        }

        const customerId =
          typeof invoice.customer === "string" ? invoice.customer : null;
        const subscriptionId =
          typeof (invoice as unknown as { subscription?: string }).subscription === "string"
            ? ((invoice as unknown as { subscription?: string }).subscription ?? null)
            : null;
        const rawPrice = invoice.lines?.data?.[0]?.pricing?.price_details?.price ?? null;
        const priceId: string | null =
          typeof rawPrice === "string" ? rawPrice : rawPrice?.id ?? null;
        const tier = tierForPriceId(priceId) as "plus" | "pro" | "free";
        const lineInterval = invoice.lines?.data?.[0]?.period;
        const interval: "monthly" | "annual" | null =
          lineInterval && lineInterval.end - lineInterval.start > 60 * 60 * 24 * 60
            ? "annual"
            : "monthly";

        // Look up user_id by customer.
        let userId: string | null = null;
        try {
          const { data: profile } = await supabase
            .from("profiles")
            .select("id")
            .eq("stripe_customer_id", customerId)
            .single();
          userId = profile?.id ?? null;
        } catch {
          // ignore
        }

        if (tier !== "free") {
          await supabase
            .from("payments")
            .upsert(
              {
                stripe_event_id: event.id,
                stripe_invoice_id: invoice.id,
                stripe_subscription_id: subscriptionId,
                stripe_customer_id: customerId,
                stripe_price_id: priceId,
                user_id: userId,
                email: invoice.customer_email ?? null,
                tier,
                interval,
                amount_cents: invoice.amount_paid ?? 0,
                currency: invoice.currency ?? "usd",
                event_type: "invoice.paid",
              },
              { onConflict: "stripe_event_id", ignoreDuplicates: true },
            )
            .then(({ error }) => {
              if (error) console.error("[stripe-webhook] renewal insert failed", error);
            });
        }
        break;
      }

      case "customer.subscription.updated":
      case "customer.subscription.created": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId =
          typeof sub.customer === "string" ? sub.customer : sub.customer.id;
        const isActive =
          sub.status === "active" || sub.status === "trialing";
        const priceId = sub.items?.data?.[0]?.price.id ?? null;
        const tier = isActive ? tierForPriceId(priceId) : "free";
        // Use the first item's current_period_end (subscription-level value
        // was removed from the Stripe types in the 2025 API version).
        const periodEnd = sub.items?.data?.[0]?.current_period_end;
        await supabase
          .from("profiles")
          .update({
            plan_type: tier,
            pro_until: periodEnd
              ? new Date(periodEnd * 1000).toISOString()
              : null,
            stripe_subscription_id: sub.id,
            stripe_price_id: priceId,
            updated_at: new Date().toISOString(),
          })
          .eq("stripe_customer_id", customerId);

        // Look up email and sync to Loops (don't fail webhook if this errors).
        try {
          const { data: profile } = await supabase
            .from("profiles")
            .select("email")
            .eq("stripe_customer_id", customerId)
            .single();
          if (profile?.email) {
            await onTierChanged(profile.email, tier);
            await captureServerEvent(profile.email, "subscription_updated", {
              tier,
              status: sub.status,
            });
          }
        } catch (e) {
          console.error("[stripe-webhook] loops sync failed", e);
        }
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId =
          typeof sub.customer === "string" ? sub.customer : sub.customer.id;
        await supabase
          .from("profiles")
          .update({
            plan_type: "free",
            pro_until: null,
            stripe_subscription_id: null,
            stripe_price_id: null,
            updated_at: new Date().toISOString(),
          })
          .eq("stripe_customer_id", customerId);

        try {
          const { data: profile } = await supabase
            .from("profiles")
            .select("email")
            .eq("stripe_customer_id", customerId)
            .single();
          if (profile?.email) {
            await onTierChanged(profile.email, "free");
            await captureServerEvent(profile.email, "subscription_cancelled", {
              tier: "free",
            });
          }
        } catch (e) {
          console.error("[stripe-webhook] loops sync failed", e);
        }
        break;
      }

      default:
        // Ignore other event types — they aren't relevant to plan state.
        break;
    }
  } catch (e) {
    console.error("[stripe-webhook] handler error", e);
    // Return 500 so Stripe retries.
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  // Touch `stripe` so it's not flagged as unused; harmless no-op.
  void stripe;

  return NextResponse.json({ ok: true, received: true });
}
