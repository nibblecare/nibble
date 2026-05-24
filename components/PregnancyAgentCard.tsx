"use client";

/**
 * PregnancyAgentCard
 *
 * Dashboard card that surfaces the most recent proactive nutrition
 * check. Plus+ tier feature. Shows:
 *   - When the agent last looked
 *   - Top nutrient gaps with current vs target
 *   - The agent's recommendation text
 *   - Region-aware HKTVmall product cards (Phase 5)
 *
 * No-ops for free users and for non-pregnant profiles.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, ArrowRight, AlertCircle } from "lucide-react";
import { useActiveBaby, useUser } from "@/lib/hooks";
import { hasPregnancyData, hasTierAccess, type NutrientKey } from "@/lib/types";
import {
  NutrientGapFulfillment,
  type RecommendedGap,
} from "@/components/NutrientGapFulfillment";
import { detectRegion } from "@/lib/region-detect";

interface HistoryGap {
  nutrient: NutrientKey;
  label: string;
  unit: string;
  current: number;
  target: number;
  percentOfTarget: number;
  priority: "critical" | "high" | "medium";
  isPriorityNutrient: boolean;
}

interface HistoryRow {
  id: string;
  check_date: string;
  gaps_found: HistoryGap[] | null;
  notification_sent: boolean;
  notification_title: string | null;
  notification_body: string | null;
  reason: string | null;
  created_at: string;
}

function formatCheckedAt(iso: string): string {
  const d = new Date(iso);
  const now = Date.now();
  const diffMin = Math.floor((now - d.getTime()) / 60000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return d.toLocaleDateString();
}

export function PregnancyAgentCard() {
  const user = useUser();
  const baby = useActiveBaby();
  const [latest, setLatest] = useState<HistoryRow | null>(null);
  const [loaded, setLoaded] = useState(false);

  const showCard = hasPregnancyData(baby) && user && hasTierAccess(user.planType, "plus");

  const load = useCallback(async () => {
    if (!baby) return;
    try {
      const res = await fetch(
        `/api/notifications/history?pregnancyId=${encodeURIComponent(baby.id)}`,
      );
      if (res.ok) {
        const data = await res.json();
        setLatest(data.latest as HistoryRow | null);
      }
    } finally {
      setLoaded(true);
    }
  }, [baby]);

  useEffect(() => {
    if (showCard) load();
  }, [showCard, load]);

  if (!showCard || !loaded) return null;

  // Haven't run yet — explain what they'll see soon.
  if (!latest) {
    return (
      <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-stone-100">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl bg-lilac-100 text-lilac-400">
            <Sparkles size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-stone-900">
              Your daily nutrition coach is ready
            </p>
            <p className="mt-1 text-xs text-stone-500">
              Tomorrow morning we&apos;ll check yesterday&apos;s intake and
              ping you if any nutrients look low.
            </p>
            <Link
              href="/settings/notifications"
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-lilac-400 hover:underline"
            >
              Settings
              <ArrowRight size={12} />
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const gaps = latest.gaps_found ?? [];
  const hasGaps = gaps.length > 0;
  const region = detectRegion(
    { region: user?.region },
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : undefined,
  );

  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-stone-100">
      <div className="flex items-start gap-3">
        <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl ${
          hasGaps
            ? "bg-amber-100 text-amber-600"
            : "bg-mint-100 text-mint-600"
        }`}>
          {hasGaps ? <AlertCircle size={18} /> : <Sparkles size={18} />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-stone-900">
              {latest.notification_title ??
                (hasGaps ? "Nutrition check" : "All on track")}
            </p>
            <span className="text-[11px] text-stone-400">
              {formatCheckedAt(latest.created_at)}
            </span>
          </div>
          {latest.notification_body && (
            <p className="mt-1 text-xs leading-relaxed text-stone-600">
              {latest.notification_body}
            </p>
          )}

          {hasGaps && (
            <ul className="mt-3 space-y-1.5">
              {gaps.slice(0, 3).map((g) => (
                <li
                  key={g.nutrient}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="font-medium text-stone-700">{g.label}</span>
                  <span className="font-mono text-stone-500">
                    {g.current}
                    {g.unit} / {g.target}
                    {g.unit}{" "}
                    <span
                      className={
                        g.priority === "critical"
                          ? "text-red-500"
                          : g.priority === "high"
                            ? "text-amber-600"
                            : "text-stone-500"
                      }
                    >
                      ({g.percentOfTarget}%)
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {hasGaps && (
        <NutrientGapFulfillment
          gaps={gaps as RecommendedGap[]}
          region={region}
        />
      )}
    </section>
  );
}
