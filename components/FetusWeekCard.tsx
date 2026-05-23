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
import { getRecentUserMessage } from "@/lib/ai-chat-store";
import { listSonograms, type SonogramRow } from "@/lib/sonogram";

// ────────────────────────────────────────────────────────────────
// Sprite-sheet constants
// The source image at /public/fetus/grid.png is laid out as 8 columns
// × 5 rows of cells. Each cell has:
//   - a colored "Week N" badge at the top
//   - 2-4 lines of description text below it
//   - the illustration at the bottom (variable size, but its TOP edge
//     varies because text length varies)
//
// Because the illustration's top edge is irregular, we crop a
// generous bottom slice that's guaranteed to contain the full
// illustration on every cell. Pad as needed (transparent whitespace
// is fine — the illustration is centered visually).
const COLS = 8;
const ROWS = 5;
// Fraction of each cell, from the top, where the illustration zone
// BEGINS. Anything above this is text/badge that should be cropped
// out. Bottom_pct should usually be 100 to keep the bottom of the
// illustration. Tune up/down based on how the real image renders.
const ILLU_TOP_PCT = 38;
const ILLU_BOTTOM_PCT = 100;
// ────────────────────────────────────────────────────────────────

/**
 * Crop a single week's illustration from the master grid using Canvas.
 * Cached per-week as a data URL so we only crop once. Falls back to
 * null if the image hasn't loaded yet — the UI shows a placeholder.
 */
const cropCache = new Map<number, string>();
let masterImage: HTMLImageElement | null = null;
let masterPromise: Promise<HTMLImageElement> | null = null;

function loadMaster(): Promise<HTMLImageElement> {
  if (masterImage) return Promise.resolve(masterImage);
  if (masterPromise) return masterPromise;
  masterPromise = new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      masterImage = img;
      resolve(img);
    };
    img.onerror = (e) => reject(e);
    img.src = "/fetus/grid.png";
  });
  return masterPromise;
}

async function cropWeek(week: number): Promise<string | null> {
  const w = Math.max(1, Math.min(COLS * ROWS, week));
  if (cropCache.has(w)) return cropCache.get(w)!;

  let img: HTMLImageElement;
  try {
    img = await loadMaster();
  } catch {
    return null;
  }

  const idx = w - 1;
  const col = idx % COLS;
  const row = Math.floor(idx / COLS);

  const cellW = img.naturalWidth / COLS;
  const cellH = img.naturalHeight / ROWS;
  const cropX = Math.round(col * cellW);
  const cropY = Math.round(row * cellH + (ILLU_TOP_PCT / 100) * cellH);
  const cropW = Math.round(cellW);
  const cropH = Math.round(((ILLU_BOTTOM_PCT - ILLU_TOP_PCT) / 100) * cellH);

  const canvas = document.createElement("canvas");
  canvas.width = cropW;
  canvas.height = cropH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

  const dataUrl = canvas.toDataURL("image/png");
  cropCache.set(w, dataUrl);
  return dataUrl;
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

/**
 * Cache key.
 *
 * Includes a `fingerprint` so that high-emotion context changes — like
 * mom uploading a new sonogram — immediately bust the cache, even
 * mid-day. Without this, a fresh upload wouldn't be reflected on the
 * card until tomorrow.
 */
function todayKey(babyId: string, week: number, fingerprint: string): string {
  const tz = new Date().getTimezoneOffset() * 60000;
  const date = new Date(Date.now() - tz).toISOString().split("T")[0];
  return `${babyId}|${week}|${date}|${fingerprint}`;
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
  const [croppedUrl, setCroppedUrl] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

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

  // Crop the current week's illustration off the master grid.
  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    setCroppedUrl(null);
    cropWeek(clampedWeek)
      .then((url) => {
        if (cancelled) return;
        if (url) setCroppedUrl(url);
        else setImageFailed(true);
      })
      .catch(() => {
        if (!cancelled) setImageFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [clampedWeek]);

  // Load (or fetch) the daily message.
  useEffect(() => {
    if (!baby || !user) return;
    let cancelled = false;

    (async () => {
      // Resolve the latest sonogram FIRST so it can both shape the
      // payload and fingerprint the cache key.
      const sonos = await listSonograms(baby.id).catch(() => [] as SonogramRow[]);
      const latest = sonos[0];
      const sonoContext = sonogramContext(latest);
      const fingerprint = latest?.id ?? "no-sono";
      const key = todayKey(baby.id, clampedWeek, fingerprint);

      const cache = readCache();
      if (cache[key]?.message) {
        if (!cancelled) setMessage(cache[key].message);
        return;
      }

      if (!cancelled) setLoading(true);
      try {
        const seen = new Set<string>();
        const recentFoods: string[] = [];
        for (const f of foods.slice(-20).reverse()) {
          if (seen.has(f.name)) continue;
          seen.add(f.name);
          recentFoods.push(f.name);
          if (recentFoods.length >= 6) break;
        }
        const recent = await getRecentUserMessage().catch(() => null);
        const lastUserChatMessage = recent?.content?.slice(0, 240) ?? null;

        const r = await fetch("/api/ai/fetus-message", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            week: clampedWeek,
            trimester,
            motherFirstName: user.displayName?.split(" ")[0],
            recentFoods,
            lastUserChatMessage,
            recentSonogram: sonoContext,
            dueDate: baby.dueDate ?? null,
          }),
        });
        const j = (await r.json()) as { ok: boolean; message?: string };
        if (cancelled) return;
        if (!j.ok || !j.message) {
          setMessage(fallbackFor(clampedWeek));
          return;
        }
        setMessage(j.message);
        const next = readCache();
        next[key] = {
          message: j.message,
          week: clampedWeek,
          generatedAt: new Date().toISOString(),
        };
        writeCache(next);
      } catch {
        if (!cancelled) setMessage(fallbackFor(clampedWeek));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [baby, user, clampedWeek, trimester, foods]);

  async function refresh() {
    if (!baby || !user || loading) return;
    setLoading(true);

    try {
      const sonos = await listSonograms(baby.id).catch(() => [] as SonogramRow[]);
      const latest = sonos[0];
      const sonoContext = sonogramContext(latest);
      const fingerprint = latest?.id ?? "no-sono";
      const key = todayKey(baby.id, clampedWeek, fingerprint);

      // Invalidate this key so we always hit the API on manual refresh.
      const cache = readCache();
      delete cache[key];
      writeCache(cache);

      const seen = new Set<string>();
      const recentFoods: string[] = [];
      for (const f of foods.slice(-20).reverse()) {
        if (seen.has(f.name)) continue;
        seen.add(f.name);
        recentFoods.push(f.name);
        if (recentFoods.length >= 6) break;
      }

      const recent = await getRecentUserMessage().catch(() => null);
      const lastUserChatMessage = recent?.content?.slice(0, 240) ?? null;

      const r = await fetch("/api/ai/fetus-message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          week: clampedWeek,
          trimester,
          motherFirstName: user.displayName?.split(" ")[0],
          recentFoods,
          lastUserChatMessage,
          recentSonogram: sonoContext,
          dueDate: baby.dueDate ?? null,
        }),
      });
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
      }
    } catch {
      // Fallback message is fine.
    } finally {
      setLoading(false);
    }
  }

  // Helper: shape a SonogramRow into the slim payload the API expects.
  // Returns null if the row is missing or older than 14 days (post-window
  // sonograms shouldn't be referenced as "I saw you").
  function sonogramContext(row: SonogramRow | undefined) {
    if (!row) return null;
    const refDate = row.captured_at
      ? new Date(row.captured_at).getTime()
      : new Date(row.created_at).getTime();
    const daysAgo = Math.max(
      0,
      Math.floor((Date.now() - refDate) / (24 * 60 * 60 * 1000)),
    );
    if (daysAgo > 14) return null;
    return {
      daysAgo,
      gaWeeks: row.ga_weeks ?? null,
      summary: row.ai_summary ?? null,
    };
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

      {/* Fetus illustration — cropped client-side via canvas */}
      <div className="mt-2 flex items-center justify-center">
        {croppedUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={croppedUrl}
            alt={`Fetus at week ${clampedWeek}`}
            className="h-44 w-auto object-contain sm:h-52"
          />
        ) : imageFailed ? (
          <div className="flex h-44 w-44 items-center justify-center rounded-full bg-lilac-100 sm:h-52 sm:w-52">
            <Heart size={56} className="text-lilac-300" fill="currentColor" />
          </div>
        ) : (
          // Loading state while canvas is cropping
          <div className="h-44 w-44 animate-pulse rounded-2xl bg-lilac-50 sm:h-52 sm:w-52" />
        )}
      </div>
    </section>
  );
}
