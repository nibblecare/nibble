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
import { createServerSupabase } from "@/lib/supabase/server";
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

  // 2. Identify the caller.
  let userId: string;
  let tier: PlanType = "free";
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
    const { data: profile } = await supabase
      .from("profiles")
      .select("plan_type")
      .eq("id", user.id)
      .single();
    tier = (profile?.plan_type as PlanType | undefined) ?? "free";
  } catch {
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401 },
    );
  }

  // 3. Authoritative tier-cap check.
  const supabase = await createServerSupabase();
  const { count, error: countError } = await supabase
    .from("babies")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);

  if (countError) {
    console.error("[add-profile] count failed", countError);
    return NextResponse.json(
      { ok: false, error: "internal_error" },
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

  // 4. Insert.
  const { data: inserted, error: insertError } = await supabase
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
      { ok: false, error: "internal_error" },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, baby: inserted });
}
