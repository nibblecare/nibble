/**
 * POST /api/profiles/add
 *
 * Authoritative tier-cap enforcement for adding a new baby profile.
 *
 * Body: { name, birthdate, sex, allergies? }
 *
 * Returns:
 *   200 { ok: true, baby: { ... } }      — inserted, returns the row
 *   401 { ok: false, error: "unauthorized" }
 *   402 { ok: false, error: "tier_cap_reached", limit, tier }
 *   400 { ok: false, error: "invalid_input" }
 *
 * The client (app/settings/baby/new/page.tsx) calls this, then on success
 * mirrors the new row into localStorage. The two-step flow exists because
 * Nibble runs in two modes:
 *   - Signed-in (Supabase) — this endpoint is authoritative.
 *   - Anonymous local-only (dev / pre-auth) — the client falls back to a
 *     pure-localStorage add when this endpoint returns 401.
 */

import { NextResponse } from "next/server";
import {
  createServerSupabase,
  createServiceRoleSupabase,
} from "@/lib/supabase/server";
import { PROFILE_LIMITS, type PlanType } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface AddProfileBody {
  name?: unknown;
  birthdate?: unknown;
  sex?: unknown;
  allergies?: unknown;
}

export async function POST(req: Request) {
  // 1. Parse and validate input.
  let body: AddProfileBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_input" },
      { status: 400 },
    );
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const birthdate = typeof body.birthdate === "string" ? body.birthdate : "";
  const sexRaw = typeof body.sex === "string" ? body.sex : "unspecified";
  const sex: "male" | "female" | "unspecified" =
    sexRaw === "male" || sexRaw === "female" ? sexRaw : "unspecified";
  const allergies = Array.isArray(body.allergies)
    ? body.allergies.filter((a): a is string => typeof a === "string")
    : [];

  if (!name || !birthdate) {
    return NextResponse.json(
      { ok: false, error: "invalid_input" },
      { status: 400 },
    );
  }
  // Birthdate must be a valid ISO date string and not in the future.
  const birthMs = Date.parse(birthdate);
  if (Number.isNaN(birthMs) || birthMs > Date.now()) {
    return NextResponse.json(
      { ok: false, error: "invalid_input" },
      { status: 400 },
    );
  }

  // 2. Identify the caller via the user-auth client (RLS applies).
  let userId: string;
  let userEmail: string | null;
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "unauthorized" },
        { status: 401 },
      );
    }
    userId = user.id;
    userEmail = user.email ?? null;
  } catch (e) {
    console.error("[add-profile] auth check failed", e);
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401 },
    );
  }

  // From here on, use the service-role client to bypass RLS. We've already
  // authenticated the user above; we enforce user_id on every write
  // ourselves. This avoids subtle RLS issues (e.g. missing profile row,
  // session race conditions) that previously caused 500s.
  const admin = createServiceRoleSupabase();

  // 3. Make sure a profiles row exists for this user. The on-signup trigger
  //    should have created one, but if it didn't (or the user is from
  //    before the trigger), we upsert defensively. The babies table FKs
  //    onto profiles, so the insert below requires this row.
  const { error: profileError } = await admin.from("profiles").upsert(
    { id: userId, email: userEmail ?? "" },
    { onConflict: "id", ignoreDuplicates: true },
  );
  if (profileError) {
    console.error("[add-profile] profile upsert failed", profileError);
    return NextResponse.json(
      {
        ok: false,
        error: "profile_upsert_failed",
        detail: profileError.message,
      },
      { status: 500 },
    );
  }

  // 4. Read the user's tier (defaults to "free" if missing).
  let tier: PlanType = "free";
  const { data: profile } = await admin
    .from("profiles")
    .select("plan_type")
    .eq("id", userId)
    .maybeSingle();
  if (profile?.plan_type) tier = profile.plan_type as PlanType;

  // 5. Authoritative tier-cap check.
  const { count, error: countError } = await admin
    .from("babies")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if (countError) {
    console.error("[add-profile] count failed", countError);
    return NextResponse.json(
      { ok: false, error: "count_failed", detail: countError.message },
      { status: 500 },
    );
  }

  const currentCount = count ?? 0;
  const limit = PROFILE_LIMITS[tier];
  if (currentCount >= limit) {
    return NextResponse.json(
      {
        ok: false,
        error: "tier_cap_reached",
        limit: limit === Infinity ? null : limit,
        tier,
      },
      { status: 402 },
    );
  }

  // 6. Insert the baby row.
  const { data: inserted, error: insertError } = await admin
    .from("babies")
    .insert({
      user_id: userId,
      name,
      birthdate,
      sex,
      allergies,
      dietary_restrictions: [],
    })
    .select()
    .single();
  if (insertError) {
    console.error("[add-profile] insert failed", insertError);
    return NextResponse.json(
      { ok: false, error: "insert_failed", detail: insertError.message },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, baby: inserted });
}
