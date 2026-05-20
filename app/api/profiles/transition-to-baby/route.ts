/**
 * POST /api/profiles/transition-to-baby
 *
 * Flips an in-progress pregnancy profile to a born baby. Crucially keeps
 * the same row id so every FK-linked food/feeding/growth entry survives
 * the transition.
 *
 * Body: {
 *   profileId: string;          // babies.id to transition
 *   birthdate: string;          // ISO YYYY-MM-DD (must be today or earlier)
 *   sex: "male" | "female" | "unspecified";
 *   birthWeightKg?: number;     // optional initial growth measurement
 *   birthLengthCm?: number;
 * }
 *
 * Returns:
 *   200 { ok: true, baby: <row> }
 *   401 { ok: false, error: "unauthorized" }
 *   404 { ok: false, error: "not_found" }       — profile doesn't belong to caller
 *   409 { ok: false, error: "not_pregnant" }    — profile is already a born baby
 *   400 { ok: false, error: "invalid_input", detail }
 */

import { NextResponse } from "next/server";
import {
  createServerSupabase,
  createServiceRoleSupabase,
} from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface TransitionBody {
  profileId?: unknown;
  birthdate?: unknown;
  sex?: unknown;
  birthWeightKg?: unknown;
  birthLengthCm?: unknown;
}

export async function POST(req: Request) {
  // 1. Parse + validate input.
  let body: TransitionBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_input", detail: "bad JSON" },
      { status: 400 },
    );
  }

  const profileId = typeof body.profileId === "string" ? body.profileId : "";
  const birthdate = typeof body.birthdate === "string" ? body.birthdate : "";
  const sexRaw = typeof body.sex === "string" ? body.sex : "unspecified";
  const sex: "male" | "female" | "unspecified" =
    sexRaw === "male" || sexRaw === "female" ? sexRaw : "unspecified";
  const birthWeightKg =
    typeof body.birthWeightKg === "number" && body.birthWeightKg > 0
      ? body.birthWeightKg
      : null;
  const birthLengthCm =
    typeof body.birthLengthCm === "number" && body.birthLengthCm > 0
      ? body.birthLengthCm
      : null;

  if (!profileId) {
    return NextResponse.json(
      { ok: false, error: "invalid_input", detail: "profileId required" },
      { status: 400 },
    );
  }
  if (!birthdate) {
    return NextResponse.json(
      { ok: false, error: "invalid_input", detail: "birthdate required" },
      { status: 400 },
    );
  }
  const birthMs = Date.parse(birthdate);
  if (Number.isNaN(birthMs) || birthMs > Date.now()) {
    return NextResponse.json(
      { ok: false, error: "invalid_input", detail: "birthdate must be today or earlier" },
      { status: 400 },
    );
  }

  // 2. Authenticate.
  let userId: string;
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
  } catch (e) {
    console.error("[transition-to-baby] auth failed", e);
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401 },
    );
  }

  // 3. Verify the profile belongs to this user AND is currently a pregnancy.
  const admin = createServiceRoleSupabase();
  const { data: existing, error: fetchError } = await admin
    .from("babies")
    .select("id, user_id, is_pregnancy")
    .eq("id", profileId)
    .maybeSingle();

  if (fetchError) {
    console.error("[transition-to-baby] fetch failed", fetchError);
    return NextResponse.json(
      { ok: false, error: "internal_error", detail: fetchError.message },
      { status: 500 },
    );
  }
  if (!existing || existing.user_id !== userId) {
    return NextResponse.json(
      { ok: false, error: "not_found" },
      { status: 404 },
    );
  }
  if (existing.is_pregnancy === false) {
    return NextResponse.json(
      { ok: false, error: "not_pregnant" },
      { status: 409 },
    );
  }

  // 4. Update the same row — preserves baby_id FKs across food_logs etc.
  const { data: updated, error: updateError } = await admin
    .from("babies")
    .update({
      is_pregnancy: false,
      birthdate,
      sex,
      birthed_at: new Date().toISOString(),
      due_date: null,
      last_menstrual_period: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", profileId)
    .select()
    .single();

  if (updateError) {
    console.error("[transition-to-baby] update failed", updateError);
    return NextResponse.json(
      { ok: false, error: "update_failed", detail: updateError.message },
      { status: 500 },
    );
  }

  // 5. Optional initial growth measurement.
  if (birthWeightKg !== null || birthLengthCm !== null) {
    const { error: growthError } = await admin.from("growth_entries").insert({
      user_id: userId,
      baby_id: profileId,
      measured_at: `${birthdate}T00:00:00.000Z`,
      weight_kg: birthWeightKg,
      height_cm: birthLengthCm,
    });
    if (growthError) {
      // Not fatal — log and continue. The user can add this manually.
      console.warn(
        "[transition-to-baby] growth insert failed",
        growthError,
      );
    }
  }

  return NextResponse.json({ ok: true, baby: updated });
}
