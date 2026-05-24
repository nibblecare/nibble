/**
 * GET  /api/notifications/preferences  → current user's preferences (or defaults)
 * PUT  /api/notifications/preferences  → update preferences (upsert)
 *
 * Body shape (all fields optional, only present fields are updated):
 *   {
 *     dailyCheckEnabled?: boolean,
 *     checkTimeUtc?: number,       // 0-23
 *     nutrientPriorities?: NutrientKey[],
 *     alertThreshold?: number,     // 50-100
 *   }
 */

import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import type { NotificationPreference, NutrientKey } from "@/lib/types";

const DEFAULTS: Omit<NotificationPreference, "userId" | "lastNotificationDate"> = {
  dailyCheckEnabled: true,
  checkTimeUtc: 0,
  nutrientPriorities: ["iron", "folate", "calcium"],
  alertThreshold: 70,
};

interface PrefRow {
  user_id: string;
  daily_check_enabled: boolean;
  check_time_utc: number;
  nutrient_priorities: string[];
  alert_threshold: number;
  last_notification_date: string | null;
}

function rowToPref(row: PrefRow): NotificationPreference {
  return {
    userId: row.user_id,
    dailyCheckEnabled: row.daily_check_enabled,
    checkTimeUtc: row.check_time_utc,
    nutrientPriorities: row.nutrient_priorities as NutrientKey[],
    alertThreshold: row.alert_threshold,
    lastNotificationDate: row.last_notification_date ?? undefined,
  };
}

export async function GET() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("notification_preferences")
    .select(
      "user_id, daily_check_enabled, check_time_utc, nutrient_priorities, alert_threshold, last_notification_date",
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("[notif-prefs] select failed", error);
    return NextResponse.json({ ok: false, error: "db_error" }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({
      ok: true,
      preferences: { userId: user.id, ...DEFAULTS },
    });
  }
  return NextResponse.json({ ok: true, preferences: rowToPref(data) });
}

interface UpdateBody {
  dailyCheckEnabled?: boolean;
  checkTimeUtc?: number;
  nutrientPriorities?: NutrientKey[];
  alertThreshold?: number;
}

const ALLOWED_NUTRIENTS: NutrientKey[] = [
  "calories", "protein", "carbs", "fat", "fiber", "water",
  "vitaminA", "vitaminC", "vitaminD", "vitaminB6", "vitaminB12",
  "riboflavin", "folate", "iron", "zinc", "calcium",
];

export async function PUT(req: Request) {
  let body: UpdateBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  // Validate / coerce.
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.dailyCheckEnabled === "boolean") {
    patch.daily_check_enabled = body.dailyCheckEnabled;
  }
  if (typeof body.checkTimeUtc === "number") {
    const hour = Math.round(body.checkTimeUtc);
    if (hour < 0 || hour > 23) {
      return NextResponse.json(
        { ok: false, error: "invalid_check_time" },
        { status: 400 },
      );
    }
    patch.check_time_utc = hour;
  }
  if (Array.isArray(body.nutrientPriorities)) {
    const filtered = body.nutrientPriorities.filter((n) =>
      ALLOWED_NUTRIENTS.includes(n),
    );
    patch.nutrient_priorities = filtered;
  }
  if (typeof body.alertThreshold === "number") {
    const pct = Math.round(body.alertThreshold);
    if (pct < 50 || pct > 100) {
      return NextResponse.json(
        { ok: false, error: "invalid_threshold" },
        { status: 400 },
      );
    }
    patch.alert_threshold = pct;
  }

  // Need at least one mutable field besides updated_at.
  if (Object.keys(patch).length <= 1) {
    return NextResponse.json({ ok: false, error: "no_fields" }, { status: 400 });
  }

  const { error } = await supabase
    .from("notification_preferences")
    .upsert({ user_id: user.id, ...DEFAULTS, ...patch }, { onConflict: "user_id" });

  if (error) {
    console.error("[notif-prefs] upsert failed", error);
    return NextResponse.json({ ok: false, error: "db_error" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
