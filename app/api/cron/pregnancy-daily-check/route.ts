/**
 * Daily proactive nutrition check — Vercel Cron entry point.
 *
 * Runs once per day (see vercel.json `crons`). For every Plus+ user
 * with an active pregnancy and an opt-in `notification_preferences`
 * row, it:
 *   1. Loads yesterday's foods (server timezone, single day window).
 *   2. Runs `analyzePregnancyNutrition` to detect gaps.
 *   3. If gaps found and we haven't already notified today, sends a
 *      Web Push notification.
 *   4. Inserts a row into `notification_history` regardless (audit).
 *
 * Auth: Vercel Cron sends `Authorization: Bearer ${CRON_SECRET}`.
 * For local testing, set `CRON_SECRET` env var and call with the
 * same header.
 */

import { NextResponse } from "next/server";
import { createServiceRoleSupabase } from "@/lib/supabase/server";
import { analyzePregnancyNutrition } from "@/lib/agents/pregnancy-nutrition-agent";
import { sendPushNotification } from "@/lib/notifications-server";
import type {
  BabyProfile,
  FoodEntry,
  NutrientKey,
  NutrientTotals,
  UserProfile,
} from "@/lib/types";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

interface ProfileRow {
  id: string;
  email: string;
  plan_type: string;
  region: string | null;
}

interface BabyRow {
  id: string;
  user_id: string;
  name: string;
  birthdate: string | null;
  sex: string | null;
  allergies: string[] | null;
  dietary_restrictions: string[] | null;
  is_pregnancy: boolean;
  due_date: string | null;
  last_menstrual_period: string | null;
  birthed_at: string | null;
}

interface PreferenceRow {
  user_id: string;
  daily_check_enabled: boolean;
  check_time_utc: number;
  nutrient_priorities: string[];
  alert_threshold: number;
  last_notification_date: string | null;
}

interface FoodRow {
  id: string;
  baby_id: string;
  user_id: string;
  name: string;
  brand: string | null;
  source: string | null;
  portion_label: string | null;
  nutrition: NutrientTotals;
  logged_at: string;
  date: string;
}

function yesterdayISO(now = new Date()): string {
  const y = new Date(now);
  y.setUTCDate(y.getUTCDate() - 1);
  return y.toISOString().slice(0, 10);
}

function todayISO(now = new Date()): string {
  return new Date(now).toISOString().slice(0, 10);
}

function profileRowToUser(row: ProfileRow): UserProfile {
  return {
    email: row.email,
    createdAt: "",
    planType: row.plan_type as UserProfile["planType"],
    acceptedDisclaimer: true,
    // Timezone lives only in localStorage today; default to UTC for the
    // cron's "yesterday" window. Per-user timezones can be added later
    // via a profiles.timezone column + migration if/when we want
    // per-user-local windows.
    timezone: "UTC",
    unitSystem: "metric",
    babies: [],
    activeBabyId: "",
    region: (row.region as UserProfile["region"]) ?? undefined,
  };
}

function babyRowToProfile(row: BabyRow): BabyProfile {
  return {
    id: row.id,
    name: row.name,
    birthdate: row.birthdate ?? "",
    sex: (row.sex as BabyProfile["sex"]) ?? "unspecified",
    allergies: row.allergies ?? [],
    dietaryRestrictions: row.dietary_restrictions ?? [],
    isPregnancy: row.is_pregnancy,
    dueDate: row.due_date ?? undefined,
    lastMenstrualPeriod: row.last_menstrual_period ?? undefined,
    birthedAt: row.birthed_at ?? undefined,
  };
}

function foodRowToEntry(row: FoodRow): FoodEntry {
  return {
    id: row.id,
    babyId: row.baby_id,
    date: row.date,
    loggedAt: row.logged_at,
    name: row.name,
    brand: row.brand ?? undefined,
    source: (row.source as FoodEntry["source"]) ?? "manual",
    portionGrams: 0,
    portionLabel: row.portion_label ?? "",
    nutrition: row.nutrition,
    allergenTags: [],
  };
}

export async function GET(req: Request) {
  const expected = process.env.CRON_SECRET;
  if (expected) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${expected}`) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
  }

  const supabase = createServiceRoleSupabase();
  const startedAt = new Date();
  const checkDate = todayISO(startedAt);
  const yesterday = yesterdayISO(startedAt);
  const summary = {
    processed: 0,
    notified: 0,
    skipped_no_gaps: 0,
    skipped_already_notified: 0,
    skipped_no_subscription: 0,
    skipped_disabled: 0,
    errors: 0,
  };

  try {
    // 1. Fetch eligible profiles: Plus or Pro plan only.
    const { data: profiles, error: profilesErr } = await supabase
      .from("profiles")
      .select("id, email, plan_type, region")
      .in("plan_type", ["plus", "pro"]);
    if (profilesErr) throw profilesErr;
    if (!profiles || profiles.length === 0) {
      return NextResponse.json({ ok: true, summary, message: "no plus+ users" });
    }

    const userIds = profiles.map((p: ProfileRow) => p.id);

    // 2. Fetch active pregnancies for those users.
    const { data: pregnancies, error: pregErr } = await supabase
      .from("babies")
      .select(
        "id, user_id, name, birthdate, sex, allergies, dietary_restrictions, is_pregnancy, due_date, last_menstrual_period, birthed_at",
      )
      .in("user_id", userIds)
      .eq("is_pregnancy", true)
      .is("birthed_at", null);
    if (pregErr) throw pregErr;
    if (!pregnancies || pregnancies.length === 0) {
      return NextResponse.json({ ok: true, summary, message: "no active pregnancies" });
    }

    // 3. Fetch preferences (lazily — if a row is missing, fall back to defaults).
    const { data: prefs, error: prefErr } = await supabase
      .from("notification_preferences")
      .select(
        "user_id, daily_check_enabled, check_time_utc, nutrient_priorities, alert_threshold, last_notification_date",
      )
      .in("user_id", userIds);
    if (prefErr) throw prefErr;

    const prefByUser = new Map<string, PreferenceRow>();
    for (const p of (prefs ?? []) as PreferenceRow[]) {
      prefByUser.set(p.user_id, p);
    }

    // 4. Fetch yesterday's foods for all relevant baby ids in one query.
    const pregnancyIds = (pregnancies as BabyRow[]).map((b) => b.id);
    const { data: foods, error: foodsErr } = await supabase
      .from("foods")
      .select(
        "id, baby_id, user_id, name, brand, source, portion_label, nutrition, logged_at, date",
      )
      .in("baby_id", pregnancyIds)
      .eq("date", yesterday);
    if (foodsErr) throw foodsErr;

    const foodsByBaby = new Map<string, FoodRow[]>();
    for (const f of (foods ?? []) as FoodRow[]) {
      const list = foodsByBaby.get(f.baby_id) ?? [];
      list.push(f);
      foodsByBaby.set(f.baby_id, list);
    }

    // 5. Fetch all push subscriptions for those users.
    const { data: subs, error: subsErr } = await supabase
      .from("user_notifications")
      .select("user_id, endpoint, auth_key, p256dh_key")
      .in("user_id", userIds);
    if (subsErr) throw subsErr;
    const subByUser = new Map<
      string,
      { endpoint: string; auth_key: string; p256dh_key: string }
    >();
    for (const s of subs ?? []) {
      subByUser.set(s.user_id, s);
    }

    const profileById = new Map<string, ProfileRow>();
    for (const p of profiles as ProfileRow[]) profileById.set(p.id, p);

    // 6. Process each pregnancy.
    for (const row of pregnancies as BabyRow[]) {
      summary.processed += 1;
      try {
        const profile = profileById.get(row.user_id);
        if (!profile) continue;

        const pref = prefByUser.get(row.user_id);
        if (pref && !pref.daily_check_enabled) {
          summary.skipped_disabled += 1;
          continue;
        }
        const threshold = pref?.alert_threshold ?? 70;

        const user = profileRowToUser(profile);
        const baby = babyRowToProfile(row);
        const dayFoods = (foodsByBaby.get(row.id) ?? []).map(foodRowToEntry);

        const result = await analyzePregnancyNutrition(
          user,
          baby,
          dayFoods,
          threshold,
        );

        // Filter gaps to the user's chosen priority nutrients (if any).
        const priorities = (pref?.nutrient_priorities ?? []) as NutrientKey[];
        const filteredGaps =
          priorities.length > 0
            ? result.gaps.filter((g) => priorities.includes(g.nutrient))
            : result.gaps;

        const hasGapsAfterFilter = filteredGaps.length > 0;
        const alreadyNotifiedToday = pref?.last_notification_date === checkDate;
        const subscription = subByUser.get(row.user_id);

        let notificationSent = false;
        let auditReason = result.reason;

        if (!hasGapsAfterFilter) {
          summary.skipped_no_gaps += 1;
          auditReason = "no_gaps";
        } else if (alreadyNotifiedToday) {
          summary.skipped_already_notified += 1;
          auditReason = "already_notified_today";
        } else if (!subscription) {
          summary.skipped_no_subscription += 1;
          auditReason = "no_subscription";
        } else {
          const ok = await sendPushNotification(subscription, {
            title: result.notificationTitle,
            body: result.notificationBody,
            url: "/dashboard",
          });
          if (ok) {
            notificationSent = true;
            summary.notified += 1;
            await supabase
              .from("notification_preferences")
              .upsert(
                {
                  user_id: row.user_id,
                  last_notification_date: checkDate,
                  daily_check_enabled: pref?.daily_check_enabled ?? true,
                  check_time_utc: pref?.check_time_utc ?? 0,
                  nutrient_priorities:
                    pref?.nutrient_priorities ?? ["iron", "folate", "calcium"],
                  alert_threshold: threshold,
                  updated_at: new Date().toISOString(),
                },
                { onConflict: "user_id" },
              );
          } else {
            auditReason = "push_failed";
          }
        }

        await supabase.from("notification_history").insert({
          user_id: row.user_id,
          pregnancy_id: row.id,
          check_date: checkDate,
          gaps_found: filteredGaps,
          notification_sent: notificationSent,
          notification_title: notificationSent ? result.notificationTitle : null,
          notification_body: notificationSent ? result.notificationBody : null,
          reason: auditReason,
        });
      } catch (innerErr) {
        summary.errors += 1;
        console.error("[pregnancy-daily-check] user error", row.user_id, innerErr);
      }
    }

    return NextResponse.json({
      ok: true,
      summary,
      durationMs: Date.now() - startedAt.getTime(),
    });
  } catch (err) {
    console.error("[pregnancy-daily-check] fatal", err);
    return NextResponse.json(
      { ok: false, error: "cron_failed", message: (err as Error).message },
      { status: 500 },
    );
  }
}
