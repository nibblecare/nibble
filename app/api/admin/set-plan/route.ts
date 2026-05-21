/**
 * POST /api/admin/set-plan
 *
 * Admin-only endpoint to change a user's plan_type manually. Useful for:
 *   - Comping Plus/Pro to friends, family, or testers (without Stripe)
 *   - Downgrading abusive users
 *   - Fixing webhook drift
 *
 * Body: { userId: string; planType: "free" | "plus" | "pro" }
 *
 * Auth: caller's session email must be in ADMIN_EMAILS.
 *
 * Side effects:
 *   - profiles.plan_type updated
 *   - For "free": pro_until cleared
 *   - For "plus" / "pro": pro_until set to year 2099 (lifetime comp)
 *
 * Note: this does NOT change Stripe subscriptions — if the user has an
 * active Stripe sub, the next webhook event could overwrite this change.
 * That's intentional: paid plans should match Stripe; admin overrides are
 * for un-billed users (comps, testers).
 */

import { NextResponse } from "next/server";
import {
  createServerSupabase,
  createServiceRoleSupabase,
} from "@/lib/supabase/server";
import { ADMIN_EMAILS } from "@/lib/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_PLANS = new Set(["free", "plus", "pro"] as const);
const LIFETIME_PRO_UNTIL = "2099-12-31T23:59:59.000Z";

interface SetPlanBody {
  userId?: unknown;
  planType?: unknown;
  /**
   * Optional ISO date or full timestamp. Only honored when planType is
   * "plus" or "pro". When omitted, defaults to LIFETIME_PRO_UNTIL.
   * For free plan, this field is ignored (pro_until is always cleared).
   */
  proUntil?: unknown;
}

export async function POST(req: Request) {
  // 1. Admin auth check
  let callerEmail: string;
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email || !ADMIN_EMAILS.has(user.email.toLowerCase())) {
      return NextResponse.json(
        { ok: false, error: "forbidden" },
        { status: 403 },
      );
    }
    callerEmail = user.email;
  } catch (e) {
    console.error("[admin set-plan] auth failed", e);
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401 },
    );
  }

  // 2. Parse + validate input
  let body: SetPlanBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_input" },
      { status: 400 },
    );
  }
  const userId = typeof body.userId === "string" ? body.userId : "";
  const planType = typeof body.planType === "string" ? body.planType : "";
  if (!userId) {
    return NextResponse.json(
      { ok: false, error: "invalid_input", detail: "userId required" },
      { status: 400 },
    );
  }
  if (!ALLOWED_PLANS.has(planType as "free" | "plus" | "pro")) {
    return NextResponse.json(
      { ok: false, error: "invalid_input", detail: "planType must be free/plus/pro" },
      { status: 400 },
    );
  }

  // Resolve the pro_until value. Free → always null. Plus/Pro → user-supplied
  // date if valid, otherwise lifetime.
  let proUntil: string | null;
  if (planType === "free") {
    proUntil = null;
  } else if (typeof body.proUntil === "string" && body.proUntil.trim()) {
    // Accept date-only ("2026-12-31") or full ISO timestamp. Validate by
    // round-tripping through Date.
    const candidate = body.proUntil.trim();
    const parsed = new Date(candidate);
    if (Number.isNaN(parsed.getTime())) {
      return NextResponse.json(
        { ok: false, error: "invalid_input", detail: "proUntil must be a valid date" },
        { status: 400 },
      );
    }
    // Normalize: if user passed a date-only string, treat as end-of-day UTC
    // so "until 2026-08-21" means through that whole day.
    if (/^\d{4}-\d{2}-\d{2}$/.test(candidate)) {
      proUntil = `${candidate}T23:59:59.000Z`;
    } else {
      proUntil = parsed.toISOString();
    }
  } else {
    proUntil = LIFETIME_PRO_UNTIL;
  }

  // 3. Update the row.
  const admin = createServiceRoleSupabase();
  const { data: updated, error: updateError } = await admin
    .from("profiles")
    .update({
      plan_type: planType,
      pro_until: proUntil,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId)
    .select("id, email, plan_type, pro_until")
    .single();

  if (updateError) {
    console.error("[admin set-plan] update failed", updateError);
    return NextResponse.json(
      { ok: false, error: "update_failed", detail: updateError.message },
      { status: 500 },
    );
  }

  console.log(
    `[admin set-plan] ${callerEmail} set ${updated.email} → ${updated.plan_type}`,
  );

  return NextResponse.json({ ok: true, profile: updated });
}
