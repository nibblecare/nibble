"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Sparkles, X, ChefHat, Loader2, Lock } from "lucide-react";
import { useUser, useActiveBaby, useFoods, useGrowthEntries } from "@/lib/hooks";
import { buildAiContext } from "@/lib/ai-context";
import { todayISO } from "@/lib/utils";

interface DailySummary {
  summary: string;
  gaps: string[];
  recipes: { name: string; why: string }[];
  status: "good" | "low" | "missing";
}

interface CacheEntry extends DailySummary {
  foodCountAtGeneration: number;
  generatedAt: string;
  dismissed?: boolean;
}

const CACHE_KEY = "nibble:daily-summary-cache";

function readCache(): Record<string, CacheEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeCache(cache: Record<string, CacheEntry>) {
  if (typeof window === "undefined") return;
  localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
}

export function DailySummaryBanner() {
  const user = useUser();
  const baby = useActiveBaby();
  const foods = useFoods();
  const growth = useGrowthEntries();
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const todaysFoodCount = foods.filter((f) => f.date === todayISO()).length;

  useEffect(() => {
    if (!user || !baby) return;
    if (user.planType !== "pro") return; // teaser for free users handled below

    const date = todayISO();
    const cache = readCache();
    const cached = cache[date];

    // If cached, dismissed, and food count hasn't grown much, just use cache
    if (cached?.dismissed) {
      setDismissed(true);
      setSummary(cached);
      return;
    }

    // Re-fetch if missing OR ≥2 new meals since last generation
    const shouldFetch =
      !cached || todaysFoodCount > cached.foodCountAtGeneration + 1;

    if (cached && !shouldFetch) {
      setSummary(cached);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const context = buildAiContext(user, baby, foods, growth, date);

    fetch("/api/ai/daily-summary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ context }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.ok && data.summary) {
          setSummary(data.summary);
          const cache = readCache();
          cache[date] = {
            ...data.summary,
            foodCountAtGeneration: todaysFoodCount,
            generatedAt: new Date().toISOString(),
            dismissed: false,
          };
          writeCache(cache);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, todaysFoodCount, foods, growth]);

  function dismiss() {
    setDismissed(true);
    const date = todayISO();
    const cache = readCache();
    if (cache[date]) {
      cache[date] = { ...cache[date], dismissed: true };
      writeCache(cache);
    }
  }

  if (!user) return null;

  // Free user teaser
  if (user.planType !== "pro") {
    if (dismissed) return null;
    return (
      <section className="rounded-2xl bg-gradient-to-br from-peach-100 via-cream-50 to-mint-100 p-4 ring-1 ring-peach-200">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-peach-500 text-white">
            <Sparkles size={16} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="font-display text-sm font-semibold text-stone-900">
                AI Daily Summary
              </p>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-peach-500 px-1.5 py-0.5 text-[9px] font-bold text-white">
                <Lock size={8} /> PRO
              </span>
            </div>
            <p className="mt-1 text-xs text-stone-600">
              Get a personalized summary of {baby?.name || "your baby"}'s
              daily nutrition + AI recipe ideas to fill the gaps.
            </p>
            <Link
              href="/settings"
              className="mt-2 inline-block text-xs font-semibold text-peach-600"
            >
              Upgrade to unlock →
            </Link>
          </div>
          <button
            onClick={() => setDismissed(true)}
            className="rounded-full p-1 text-stone-400 hover:bg-white/50"
          >
            <X size={14} />
          </button>
        </div>
      </section>
    );
  }

  // Pro: real summary
  if (dismissed || (!summary && !loading)) return null;

  const statusColor =
    summary?.status === "good"
      ? "from-mint-100 to-cream-50 ring-mint-200"
      : summary?.status === "low"
        ? "from-peach-100 to-cream-50 ring-peach-200"
        : "from-amber-100 to-cream-50 ring-amber-200";

  return (
    <section
      className={`rounded-2xl bg-gradient-to-br ${statusColor} p-4 ring-1`}
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-white/70 text-mint-500">
          {loading ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Sparkles size={16} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between">
            <p className="font-display text-sm font-semibold text-stone-900">
              AI Daily Summary
            </p>
            <button
              onClick={dismiss}
              className="rounded-full p-1 text-stone-400 hover:bg-white/50"
            >
              <X size={14} />
            </button>
          </div>
          {loading && !summary && (
            <p className="mt-1 text-xs text-stone-500">
              Reviewing today's intake…
            </p>
          )}
          {summary && (
            <>
              <p className="mt-1 text-sm leading-relaxed text-stone-700">
                {summary.summary}
              </p>
              {summary.gaps.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {summary.gaps.map((g) => (
                    <span
                      key={g}
                      className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-medium text-stone-700"
                    >
                      Low: {g}
                    </span>
                  ))}
                </div>
              )}
              {summary.recipes.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {summary.recipes.map((r, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 rounded-xl bg-white/60 p-2 text-xs"
                    >
                      <ChefHat
                        size={12}
                        className="mt-0.5 flex-shrink-0 text-peach-500"
                      />
                      <div>
                        <p className="font-semibold text-stone-900">
                          {r.name}
                        </p>
                        <p className="text-stone-600">{r.why}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <Link
                href="/ai"
                className="mt-3 inline-block text-xs font-semibold text-peach-600"
              >
                Ask AI for more →
              </Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
