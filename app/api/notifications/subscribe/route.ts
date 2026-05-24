/**
 * Register / unregister a Web Push subscription for the signed-in user.
 *
 * POST { endpoint, p256dh, auth, userAgent? }  → upserts the subscription
 * DELETE                                       → removes the user's row
 *
 * Auth is enforced via the user's Supabase session cookie. RLS policies
 * on user_notifications guarantee one user can't write another's row.
 */

import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

interface SubscribeBody {
  endpoint?: string;
  p256dh?: string;
  auth?: string;
  userAgent?: string;
}

export async function POST(req: Request) {
  let body: SubscribeBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (!body.endpoint || !body.p256dh || !body.auth) {
    return NextResponse.json(
      { ok: false, error: "missing_fields" },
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
    .from("user_notifications")
    .upsert(
      {
        user_id: user.id,
        endpoint: body.endpoint,
        p256dh_key: body.p256dh,
        auth_key: body.auth,
        user_agent: body.userAgent ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
  if (error) {
    console.error("[subscribe] upsert failed", error);
    return NextResponse.json({ ok: false, error: "db_error" }, { status: 500 });
  }

  // Make sure a notification_preferences row exists with sensible defaults
  // so the cron job picks this user up on the next run.
  await supabase
    .from("notification_preferences")
    .upsert(
      {
        user_id: user.id,
        daily_check_enabled: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id", ignoreDuplicates: false },
    );

  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const { error } = await supabase
    .from("user_notifications")
    .delete()
    .eq("user_id", user.id);
  if (error) {
    console.error("[subscribe] delete failed", error);
    return NextResponse.json({ ok: false, error: "db_error" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
