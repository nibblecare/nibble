/**
 * GET /api/cron/push-daily
 *
 * Vercel Cron hits this every 15 minutes. We find subscriptions whose
 * (delivery_hour, delivery_minute) matches the current time in the
 * user's local timezone, then send each one a baby-message push.
 *
 * Auth: Vercel Cron sets the `Authorization: Bearer ${CRON_SECRET}`
 * header. Anything else returns 401 so the route isn't publicly
 * triggerable.
 *
 * Pipeline per due subscription:
 *   1. Load user's active baby (pregnancy mode only — for now)
 *   2. Compute gestational week + trimester
 *   3. Gather light context (recent foods, latest sonogram, last chat)
 *   4. Call DeepSeek for the baby-voice message
 *   5. Send via web-push, dedupe via tag, log to push_subscriptions
 */

import { NextResponse } from "next/server";
import webpush from "web-push";
import { createServiceRoleSupabase } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const VAPID_PUBLIC = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY;
const VAPID_SUBJECT = process.env.VAPID_SUBJECT ?? "mailto:hello@nibble.care";

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
}

const TOLERANCE_MIN = 7; // how close "now" must be to the preferred time

interface PushSubRow {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  timezone: string;
  delivery_hour: number;
  delivery_minute: number;
  last_sent_at: string | null;
  failure_count: number;
}

interface BabyRow {
  id: string;
  name: string | null;
  is_pregnancy: boolean;
  due_date: string | null;
  last_menstrual_period: string | null;
}

function gestWeeks(b: BabyRow): number {
  const ref = b.last_menstrual_period
    ? new Date(b.last_menstrual_period)
    : b.due_date
      ? (() => {
          const d = new Date(b.due_date!);
          d.setDate(d.getDate() - 280);
          return d;
        })()
      : null;
  if (!ref) return 0;
  return Math.max(1, Math.min(40, Math.floor((Date.now() - ref.getTime()) / (7 * 24 * 60 * 60 * 1000))));
}

function localHourMinute(tz: string): { hour: number; minute: number; ymd: string } {
  // Format current time in target timezone as 24h
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = Object.fromEntries(
    f.formatToParts(new Date()).map((p) => [p.type, p.value]),
  ) as Record<string, string>;
  return {
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    ymd: `${parts.year}-${parts.month}-${parts.day}`,
  };
}

export async function GET(req: Request) {
  // 1. Auth — Vercel Cron passes a bearer token
  const auth = req.headers.get("authorization");
  if (
    !process.env.CRON_SECRET ||
    auth !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  if (!VAPID_PUBLIC || !VAPID_PRIVATE) {
    return NextResponse.json({ ok: false, error: "vapid_not_configured" }, { status: 503 });
  }

  const admin = createServiceRoleSupabase();

  // 2. Pull all active subscriptions. We do the time match in JS rather
  // than SQL so we can handle arbitrary IANA timezones (Postgres can but
  // it's awkward and slower for a small N).
  const { data: subs, error } = await admin
    .from("push_subscriptions")
    .select("*")
    .lt("failure_count", 5);
  if (error) {
    console.error("[push-cron] subs fetch failed", error);
    return NextResponse.json({ ok: false, error: "db_error" }, { status: 500 });
  }

  const rows = (subs ?? []) as PushSubRow[];
  let sent = 0;
  let skipped = 0;
  const failures: { endpoint: string; reason: string }[] = [];

  for (const sub of rows) {
    try {
      const local = localHourMinute(sub.timezone);
      const targetMin = sub.delivery_hour * 60 + sub.delivery_minute;
      const nowMin = local.hour * 60 + local.minute;
      const delta = Math.abs(nowMin - targetMin);
      if (delta > TOLERANCE_MIN) {
        skipped++;
        continue;
      }
      // Already sent today?
      if (sub.last_sent_at) {
        const lastLocal = new Intl.DateTimeFormat("en-CA", {
          timeZone: sub.timezone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        })
          .formatToParts(new Date(sub.last_sent_at))
          .reduce((acc, p) => (p.type !== "literal" ? acc + p.value : acc), "");
        // lastLocal will look like "20260524" — compare to today's ymd stripped of dashes
        if (lastLocal === local.ymd.replace(/-/g, "")) {
          skipped++;
          continue;
        }
      }

      // 3. Resolve the active baby for this user
      const { data: profile } = await admin
        .from("profiles")
        .select("active_baby_id")
        .eq("id", sub.user_id)
        .single();
      const activeId = (profile as { active_baby_id?: string } | null)?.active_baby_id;
      let baby: BabyRow | null = null;
      if (activeId) {
        const { data: b } = await admin
          .from("babies")
          .select("id, name, is_pregnancy, due_date, last_menstrual_period")
          .eq("id", activeId)
          .single();
        baby = b as BabyRow | null;
      } else {
        // Fallback: first baby owned by user
        const { data: b } = await admin
          .from("babies")
          .select("id, name, is_pregnancy, due_date, last_menstrual_period")
          .eq("user_id", sub.user_id)
          .limit(1)
          .single();
        baby = b as BabyRow | null;
      }

      // For v1 we only push pregnancy users (the baby-voice card). Skip
      // others gracefully without spending an AI call.
      if (!baby || !baby.is_pregnancy) {
        skipped++;
        continue;
      }

      const week = gestWeeks(baby);
      const trimester: 1 | 2 | 3 = week < 14 ? 1 : week < 28 ? 2 : 3;

      // 4. Generate message inline (server-to-server call to ourselves
      // would loop through the auth check; safer to inline the prompt).
      const message = await generateMessage({ week, trimester });

      // 5. Send via web-push
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify({
            title: `${baby.name ? baby.name + " says " : "A message from baby "}💗`,
            body: message,
            url: "/dashboard",
            tag: `nibble-daily-${local.ymd}`,
          }),
          { TTL: 6 * 60 * 60 }, // 6h — if device offline longer, skip
        );

        await admin
          .from("push_subscriptions")
          .update({ last_sent_at: new Date().toISOString(), failure_count: 0 })
          .eq("id", sub.id);
        sent++;
      } catch (e: unknown) {
        const status = (e as { statusCode?: number })?.statusCode;
        // 404 / 410 = subscription is dead — delete it
        if (status === 404 || status === 410) {
          await admin.from("push_subscriptions").delete().eq("id", sub.id);
          failures.push({ endpoint: sub.endpoint, reason: "subscription_gone" });
        } else {
          await admin
            .from("push_subscriptions")
            .update({ failure_count: sub.failure_count + 1 })
            .eq("id", sub.id);
          failures.push({ endpoint: sub.endpoint, reason: `webpush_${status ?? "error"}` });
        }
      }
    } catch (e) {
      console.error("[push-cron] sub processing failed", e);
      failures.push({ endpoint: sub.endpoint, reason: "internal_error" });
    }
  }

  return NextResponse.json({ ok: true, sent, skipped, total: rows.length, failures: failures.length });
}

// ────────────────────────────────────────────────────────────────
// Inline DeepSeek call. Slimmer than the public /api/ai/fetus-message
// endpoint because the cron context doesn't have the user's local
// foods/chat — those live in localStorage / IndexedDB on the device.
// For v1 we lean on week + trimester only; the dashboard card itself
// still does the rich personalization when she opens it.
// ────────────────────────────────────────────────────────────────

async function generateMessage({
  week,
  trimester,
}: {
  week: number;
  trimester: 1 | 2 | 3;
}): Promise<string> {
  const apiKey = process.env.NIBBLE_DEEPSEEK_API_KEY ?? process.env.DEEPSEEK_API_KEY;
  const fallbacks: Record<1 | 2 | 3, string[]> = {
    1: [
      "I'm tiny but I'm here. Take care of yourself today 💗",
      "So much is happening even if you can't feel me yet.",
    ],
    2: [
      "I love when you talk — I'm starting to hear you 💗",
      "Thank you for everything you ate yesterday. I used every bit.",
    ],
    3: [
      "Getting cozy in here, but ready to meet you soon 💗",
      "I can hear your heartbeat. It's my favorite sound.",
    ],
  };
  if (!apiKey) {
    const arr = fallbacks[trimester];
    return arr[Math.floor(Math.random() * arr.length)];
  }

  try {
    const r = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "deepseek-v4-flash",
        messages: [
          {
            role: "system",
            content: `You write a single short morning message from a fetus to their mother. First person ("I"), warm, ≤ 25 words, no jargon, no medical advice, one emoji max. Reference what's developing at week ${week} (trimester ${trimester}) if natural. Return JSON: {"message": "..."}`,
          },
          { role: "user", content: `Write today's morning message.` },
        ],
        response_format: { type: "json_object" },
        thinking: { type: "disabled" },
        temperature: 1.0,
        max_tokens: 150,
      }),
    });
    if (!r.ok) throw new Error("upstream");
    const j = (await r.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const parsed = JSON.parse(j.choices?.[0]?.message?.content ?? "{}") as { message?: string };
    if (parsed.message) return parsed.message;
  } catch {
    // fall through
  }
  const arr = fallbacks[trimester];
  return arr[Math.floor(Math.random() * arr.length)];
}
