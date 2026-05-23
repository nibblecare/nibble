/**
 * POST /api/push/subscribe
 * Body: { endpoint, p256dh, auth, timezone, hour, minute }
 * Auth: required
 *
 * Upserts a row in push_subscriptions for (user_id, endpoint).
 */
import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  type Body = {
    endpoint?: string;
    p256dh?: string;
    auth?: string;
    timezone?: string;
    hour?: number;
    minute?: number;
  };
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_request" }, { status: 400 });
  }

  const { endpoint, p256dh, auth, timezone } = body;
  const hour = Math.max(0, Math.min(23, Math.floor(body.hour ?? 8)));
  // Snap to 15-minute increments to match the DB constraint
  const minuteRaw = Math.floor(body.minute ?? 0);
  const minute = [0, 15, 30, 45].reduce((closest, m) =>
    Math.abs(m - minuteRaw) < Math.abs(closest - minuteRaw) ? m : closest,
  );

  if (!endpoint || !p256dh || !auth || !timezone) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  }

  const { error } = await supabase
    .from("push_subscriptions")
    .upsert(
      {
        user_id: user.id,
        endpoint,
        p256dh,
        auth,
        timezone,
        delivery_hour: hour,
        delivery_minute: minute,
        failure_count: 0,
      },
      { onConflict: "user_id,endpoint" },
    );
  if (error) {
    console.error("[push/subscribe] db error", error);
    return NextResponse.json({ ok: false, error: "db_error" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
