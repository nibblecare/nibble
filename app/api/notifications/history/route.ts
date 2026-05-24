/**
 * GET /api/notifications/history?pregnancyId=...
 *
 * Returns the most recent daily-check audit row for the active pregnancy,
 * so the dashboard can show "Agent checked you at 8 AM — these were the
 * gaps". Limited to the signed-in user via RLS.
 */

import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const pregnancyId = searchParams.get("pregnancyId");
  if (!pregnancyId) {
    return NextResponse.json(
      { ok: false, error: "missing_pregnancy_id" },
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

  const { data, error } = await supabase
    .from("notification_history")
    .select(
      "id, check_date, gaps_found, notification_sent, notification_title, notification_body, reason, created_at",
    )
    .eq("user_id", user.id)
    .eq("pregnancy_id", pregnancyId)
    .order("check_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("[notif-history] select failed", error);
    return NextResponse.json({ ok: false, error: "db_error" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, latest: data ?? null });
}
