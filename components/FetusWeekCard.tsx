"use client";

/**
 * Pregnancy-mode "Today" hero card.
 *
 * Replaces the Trimester strip + DailySummaryBanner with a single
 * personal moment: the baby's current weekly illustration + a short
 * AI message in the baby's voice (cached once per day).
 *
 * Image source: a single 8×5 sprite sheet at /public/fetus/grid.png
 * containing 40 weekly illustrations. We use CSS background-position
 * to show ONE cell, magnified so only the illustration portion (the
 * bottom of each cell) is visible — the "Week N" header and the
 * descriptive text inside each cell are cropped out.
 *
 * If the image isn't present (e.g. preview deploys), the card falls
 * back gracefully to just the speech bubble.
 */

import { useEffect, useState } from "react";
import { RefreshCw, Heart } from "lucide-react";
import { useUser, useActiveBaby, useFoods } from "@/lib/hooks";
import { gestationalWeeks, trimesterFor } from "@/lib/utils";

// ────────────────────────────────────────────────────────────────
// Sprite-sheet constants
// Adjust these if the source image's layout changes. The cropping
// math derives entirely from these four numbers.
const COLS = 8;
const ROWS = 5;
// What fraction of each cell, vertically, is occupied by the illustration
// (i.e. NOT the badge + text). Bottom 55% by default. Tune if the crop
// shows too much text or clips the illustration.
const ILLU_TOP_PCT = 45; // top of illustration as % from top of cell
const ILLU_BOTTOM_PCT = 95; // bottom of illustration as % from top of cell
// ────────────────────────────────────────────────────────────────

/** Compute the inline style for a given gestational week (1-40). */
function spriteStyle(week: number): React.CSSProperties {
  const w = Math.max(1, Math.min(COLS * ROWS, week));
  const idx = w - 1;
  const col = idx % COLS;
  const row = Math.floor(idx / COLS);

  const illuHeightPct = ILLU_BOTTOM_PCT - ILLU_TOP_PCT; // e.g. 50%
  const cellHeightFactor = 100 / illuHeightPct; // e.g. 2.0
  // Background size: 8x wide, (5 * 2.0)x tall = 1000% (in the default 50% case)
  const bgWidthPct = COLS * 100;
  const bgHeightPct = ROWS * 100 * cellHeightFactor;

  // Each cell after magnification has height = 100% * cellHeightFactor
  // The illustration starts ILLU_TOP_PCT% down inside the cell.
  // So Y-offset to align illustration's top with container's top:
  //   yOffset = -(row * cellHeight + ILLU_TOP_PCT% * cellHeight)
  //          = -(row + ILLU_TOP_PCT/100) * 100% * cellHeightFactor
  const yPct = -(row + ILLU_TOP_PCT / 100) * 100 * cellHeightFactor;
  const xPct = -col * 100;

  return {
    backgroundImage: "url(/fetus/grid.png)",
    backgroundRepeat: "no-repeat",
    backgroundSize: `${bgWidthPct}% ${bgHeightPct}%`,
    backgroundPosition: `${xPct}% ${yPct}%`,
  };
}

// ────────────────────────────────────────────────────────────────
// Message cache — same shape as DailySummaryBanner: one entry per
// YYYY-MM-DD, scoped per user+baby+week so a week-bump triggers a
// refresh automatically.
// ────────────────────────────────────────────────────────────────

interface CacheEntry {
  message: string;
  week: number;
  generatedAt: string;
}

const CACHE_KEY = "nibble:fetus-message-cache";

function readCache(): Record<string, CacheEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, CacheEntry>) : {};
  } catch {
    return {};
  }
}

function writeCache(c: Record<string, CacheEntry>) {
  if (typeof window === "undefined") return;
  localStorage.setItem(CACHE_KEY, JSON.stringify(c));
}

function todayKey(babyId: string, week: number): string {
  const tz = new Date().getTimezoneOffset() * 60000;
  const date = new Date(Date.now() - tz).toISOString().split("T")[0];
  return `${babyId}|${week}|${date}`;
}

// Static fallback messages keyed by trimester — used while AI is loading
// or if the API fails. Keep these warm and short.
const FALLBACK: Record<1 | 2 | 3, string[]> = {
  1: [
    "I'm tiny but I'm here. Take care of yourself — that's how you take care of me.",
    "So much is happening in there even if you can't feel me yet. Hi mama 💗",
  ],
  2: [
    "I love when you talk — I'm starting to hear you!",
    "Thank you for the iron and folate. I'm using every bit to grow.",
  ],
  3: [
    "I'm getting cozy in here, but also kind of ready to meet you!",
    "I can hear your heartbeat. It's my favorite sound.",
  ],
};

function fallbackFor(week: number): string {
  const t: 1 | 2 | 3 = week < 14 ? 1 : week < 28 ? 2 : 3;
  const arr = FALLBACK[t];
  return arr[Math.floor(Math.random() * arr.length)];
}

// ────────────────────────────────────────────────────────────────

export function FetusWeekCard() {
  const user = useUser();
  const baby = useActiveBaby();
  const foods = useFoods();

  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [imageOk, setImageOk] = useState(true);

  // Resolve current gestational week.
  const week = baby
    ? gestationalWeeks({
        lmp: baby.lastMenstrualPeriod,
        dueDate: baby.dueDate,
      })
    : 0;
  const clampedWeek = Math.max(1, Math.min(40, week));
  const trimester = baby
    ? trimesterFor({ lmp: baby.lastMenstrualPeriod, dueDate: baby.dueDate })
    : 1;

  // Probe whether the sprite sheet exists — falls back gracefully.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const img = new window.Image();
    img.onload = () => setImageOk(true);
    img.onerror = () => setImageOk(false);
    img.src = "/fetus/grid.png";
  }, []);

  // Load (or fetch) the daily message.
  useEffect(() => {
    if (!baby || !user) return;
    const key = todayKey(baby.id, clampedWeek);
    const cache = readCache();
    if (cache[key]?.message) {
      setMessage(cache[key].message);
      return;
    }

    setLoading(true);
    // Gather a tiny bit of context: last 6 distinct food names.
    const seen = new Set<string>();
    const recentFoods: string[] = [];
    for (const f of foods.slice(-20).reverse()) {
      if (seen.has(f.name)) continue;
      seen.add(f.name);
      recentFoods.push(f.name);
      if (recentFoods.length >= 6) break;
    }

    fetch("/api/ai/fetus-message", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        week: clampedWeek,
        trimester,
        motherFirstName: user.displayName?.split(" ")[0],
        recentFoods,
        dueDate: baby.dueDate ?? null,
      }),
    })
      .then(async (r) => {
        const j = (await r.json()) as { ok: boolean; message?: string };
        if (j.ok && j.message) {
          setMessage(j.message);
          const next = readCache();
          next[key] = {
            message: j.message,
            week: clampedWeek,
            generatedAt: new Date().toISOString(),
          };
          writeCache(next);
        } else {
          setMessage(fallbackFor(clampedWeek));
        }
      })
      .catch(() => setMessage(fallbackFor(clampedWeek)))
      .finally(() => setLoading(false));
  }, [baby, user, clampedWeek, trimester, foods]);

  async function refresh() {
    if (!baby || loading) return;
    setLoading(true);
    // Invalidate cache and re-fetch.
    const cache = readCache();
    delete cache[todayKey(baby.id, clampedWeek)];
    writeCache(cache);

    try {
      const seen = new Set<string>();
      const recentFoods: string[] = [];
      for (const f of foods.slice(-20).reverse()) {
        if (seen.has(f.name)) continue;
        seen.add(f.name);
        recentFoods.push(f.name);
        if (recentFoods.length >= 6) break;
      }
      const r = await fetch("/api/ai/fetus-message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          week: clampedWeek,
          trimester,
          motherFirstName: user?.displayName?.split(" ")[0],
          recentFoods,
          dueDate: baby.dueDate ?? null,
        }),
      });
      const j = (await r.json()) as { ok: boolean; message?: string };
      if (j.ok && j.message) {
        setMessage(j.message);
        const next = readCache();
        next[todayKey(baby.id, clampedWeek)] = {
          message: j.message,
          week: clampedWeek,
          generatedAt: new Date().toISOString(),
        };
        writeCache(next);
      }
    } catch {
      // Fallback message is fine.
    } finally {
      setLoading(false);
    }
  }

  if (!baby) return null;

  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-lilac-50 via-cream-50 to-cream-50 p-5 shadow-sm ring-1 ring-lilac-100">
      {/* Week badge */}
      <div className="mb-3 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-lilac-400 px-3 py-1 text-xs font-bold tracking-wide text-white">
          <Heart size={11} fill="currentColor" /> Week {clampedWeek}
        </span>
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          aria-label="New message from baby"
          className="rounded-full p-1.5 text-stone-400 transition hover:bg-lilac-100 hover:text-lilac-500 disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {/* Speech bubble */}
      <div className="relative mx-auto max-w-sm">
        <div className="rounded-3xl bg-white p-4 text-center shadow-md ring-1 ring-lilac-100">
          {loading && !message ? (
            <div className="space-y-2">
              <div className="mx-auto h-3 w-3/4 animate-pulse rounded bg-stone-100" />
              <div className="mx-auto h-3 w-1/2 animate-pulse rounded bg-stone-100" />
            </div>
          ) : (
            <p className="font-display text-base leading-relaxed text-stone-800 sm:text-lg">
              &ldquo;{message ?? fallbackFor(clampedWeek)}&rdquo;
            </p>
          )}
        </div>
        {/* Speech bubble tail */}
        <svg
          viewBox="0 0 24 16"
          className="mx-auto -mt-px block h-3 w-6 text-white drop-shadow-sm"
          aria-hidden
        >
          <path d="M0 0 L24 0 L12 16 Z" fill="currentColor" />
        </svg>
      </div>

      {/* Fetus illustration */}
      <div className="mt-2 flex items-center justify-center">
        {imageOk ? (
          <div
            className="aspect-square w-44 sm:w-52"
            style={spriteStyle(clampedWeek)}
            role="img"
            aria-label={`Fetus at week ${clampedWeek}`}
          />
        ) : (
          // Fallback if /public/fetus/grid.png isn't deployed yet
          <div className="flex h-44 w-44 items-center justify-center rounded-full bg-lilac-100 sm:h-52 sm:w-52">
            <Heart size={56} className="text-lilac-300" fill="currentColor" />
          </div>
        )}
      </div>
    </section>
  );
}
