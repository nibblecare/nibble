/**
 * Persist the signed-in user's region (e.g. "hk", "jp") to Supabase
 * so the daily-check cron can use it to pick the right e-commerce
 * platform for notification content. Mirrors localStorage which the
 * dashboard already uses for region-aware UI.
 */

import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import type { Region } from "@/lib/types";

const VALID_REGIONS: Region[] = [
  "hk",
  "tw",
  "sg",
  "my",
  "th",
  "jp",
  "kr",
  "unknown",
];

export async function PUT(req: Request) {
  let body: { region?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const region = body.region as Region | undefined;
  if (!region || !VALID_REGIONS.includes(region)) {
    return NextResponse.json(
      { ok: false, error: "invalid_region" },
      { status: 400 },
    );
  }

  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const { error } = await supabase
    .from("profiles")
    .update({ region, updated_at: new Date().toISOString() })
    .eq("id", user.id);

  if (error) {
    console.error("[profile-region] update failed", error);
    return NextResponse.json({ ok: false, error: "db_error" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
