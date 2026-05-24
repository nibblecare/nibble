"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, Coffee, Sun, BarChart3, Moon, Lock, Sparkles } from "lucide-react";
import { SettingsSubPage } from "@/components/settings/SubPageShell";
import { SettingsList } from "@/components/settings/SettingsList";
import { SettingsToggle } from "@/components/settings/SettingsToggle";
import { Paywall } from "@/components/Paywall";
import { NotificationPrompt } from "@/components/NotificationPrompt";
import { usePreferences, updatePreferences } from "@/lib/preferences";
import { useActiveBaby, useUser } from "@/lib/hooks";
import {
  hasTierAccess,
  hasPregnancyData,
  type NutrientKey,
  type Region,
} from "@/lib/types";
import {
  currentPushPermission,
  isPushSupported,
  unsubscribeFromPush,
} from "@/lib/notifications-client";
import { REGION_LABEL } from "@/lib/region-detect";
import { saveUser } from "@/lib/storage";

export default function NotificationsPage() {
  return (
    <SettingsSubPage
      title="Notifications"
      subtitle="Choose what to be reminded about"
    >
      <NotificationsContent />
    </SettingsSubPage>
  );
}

function NotificationsContent() {
  const user = useUser();
  const prefs = usePreferences();
  const isPro = user?.planType === "pro";
  const [paywall, setPaywall] = useState(false);
  const n = prefs.notifications;

  const update = (patch: Partial<typeof n>) =>
    updatePreferences({ notifications: patch });

  return (
    <>
      <SettingsList label="Daily reminders">
        <SettingsToggle
          icon={<Coffee size={18} />}
          tint="bg-peach-100 text-peach-600"
          label="Meal reminders"
          description="Breakfast, lunch & dinner alerts"
          checked={n.mealReminders}
          onChange={(v) => update({ mealReminders: v })}
        />
        {n.mealReminders && (
          <div className="px-4 py-3">
            <div className="grid grid-cols-3 gap-3">
              <TimeField
                label="Breakfast"
                value={n.mealTimes.breakfast}
                onChange={(v) =>
                  update({ mealTimes: { ...n.mealTimes, breakfast: v } })
                }
              />
              <TimeField
                label="Lunch"
                value={n.mealTimes.lunch}
                onChange={(v) =>
                  update({ mealTimes: { ...n.mealTimes, lunch: v } })
                }
              />
              <TimeField
                label="Dinner"
                value={n.mealTimes.dinner}
                onChange={(v) =>
                  update({ mealTimes: { ...n.mealTimes, dinner: v } })
                }
              />
            </div>
          </div>
        )}
        <SettingsToggle
          icon={<Sun size={18} />}
          tint="bg-mint-100 text-mint-500"
          label="Daily summary"
          description="Evening recap of today's nutrition"
          checked={n.dailySummary}
          onChange={(v) => update({ dailySummary: v })}
        />
        {n.dailySummary && (
          <div className="px-4 py-3">
            <TimeField
              label="Time"
              value={n.dailySummaryTime}
              onChange={(v) => update({ dailySummaryTime: v })}
            />
          </div>
        )}
      </SettingsList>

      <PregnancyAgentSection />

      <SettingsList label="Reports">
        {isPro ? (
          <SettingsToggle
            icon={<BarChart3 size={18} />}
            tint="bg-sky-100 text-sky-500"
            label="Weekly report"
            description="Sunday morning trends & insights"
            checked={n.weeklyReport}
            onChange={(v) => update({ weeklyReport: v })}
          />
        ) : (
          <button
            type="button"
            onClick={() => setPaywall(true)}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left transition active:bg-stone-50"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-500">
                <BarChart3 size={18} />
              </div>
              <div>
                <p className="text-sm font-medium text-stone-900">
                  Weekly report
                </p>
                <p className="text-xs text-stone-500">
                  Trends & insights every Sunday
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
              <Lock size={10} /> PRO
            </span>
          </button>
        )}
      </SettingsList>

      <SettingsList label="Quiet hours">
        <SettingsToggle
          icon={<Moon size={18} />}
          tint="bg-lilac-100 text-lilac-300"
          label="Enable quiet hours"
          description="No reminders during these hours"
          checked={n.quietHours.enabled}
          onChange={(v) =>
            update({ quietHours: { ...n.quietHours, enabled: v } })
          }
        />
        {n.quietHours.enabled && (
          <div className="px-4 py-3">
            <div className="grid grid-cols-2 gap-3">
              <TimeField
                label="Start"
                value={n.quietHours.start}
                onChange={(v) =>
                  update({ quietHours: { ...n.quietHours, start: v } })
                }
              />
              <TimeField
                label="End"
                value={n.quietHours.end}
                onChange={(v) =>
                  update({ quietHours: { ...n.quietHours, end: v } })
                }
              />
            </div>
          </div>
        )}
      </SettingsList>

      <div className="flex items-start gap-2 rounded-2xl bg-amber-50 p-4 text-xs text-amber-900 ring-1 ring-amber-200">
        <Bell size={14} className="mt-0.5 flex-shrink-0" />
        <span>
          Notifications need to be enabled at the device level too. We'll
          request permission the first time you turn one on.
        </span>
      </div>

      <Paywall
        open={paywall}
        onClose={() => setPaywall(false)}
        reason="Get weekly nutrition reports with trends, gaps, and tailored insights."
      />
    </>
  );
}

// ============================================================
// Pregnancy nutrition agent (proactive daily check)
// ============================================================

const NUTRIENT_LABEL: Record<NutrientKey, string> = {
  calories: "Calories",
  protein: "Protein",
  carbs: "Carbs",
  fat: "Fat",
  fiber: "Fiber",
  water: "Water",
  vitaminA: "Vitamin A",
  vitaminC: "Vitamin C",
  vitaminD: "Vitamin D",
  vitaminB6: "Vitamin B6",
  vitaminB12: "Vitamin B12",
  riboflavin: "Riboflavin",
  folate: "Folate",
  iron: "Iron",
  zinc: "Zinc",
  calcium: "Calcium",
};

const PRIORITY_CHOICES: NutrientKey[] = [
  "iron",
  "folate",
  "calcium",
  "vitaminD",
  "vitaminB12",
  "protein",
];

interface AgentPrefs {
  dailyCheckEnabled: boolean;
  checkTimeUtc: number;
  nutrientPriorities: NutrientKey[];
  alertThreshold: number;
}

function PregnancyAgentSection() {
  const user = useUser();
  const baby = useActiveBaby();
  const [loaded, setLoaded] = useState(false);
  const [prefs, setPrefs] = useState<AgentPrefs>({
    dailyCheckEnabled: true,
    checkTimeUtc: 0,
    nutrientPriorities: ["iron", "folate", "calcium"],
    alertThreshold: 70,
  });
  const [pushOptedIn, setPushOptedIn] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);

  const showSection = hasPregnancyData(baby);
  const hasAccess = user ? hasTierAccess(user.planType, "plus") : false;

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications/preferences");
      if (res.ok) {
        const data = await res.json();
        if (data.ok && data.preferences) {
          setPrefs({
            dailyCheckEnabled: data.preferences.dailyCheckEnabled,
            checkTimeUtc: data.preferences.checkTimeUtc,
            nutrientPriorities: data.preferences.nutrientPriorities,
            alertThreshold: data.preferences.alertThreshold,
          });
        }
      }
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (showSection && hasAccess) load();
  }, [showSection, hasAccess, load]);

  // Detect existing push subscription so the UI can show the right CTA.
  useEffect(() => {
    if (!isPushSupported()) return;
    (async () => {
      try {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const sub = await reg?.pushManager.getSubscription();
        setPushOptedIn(Boolean(sub) && currentPushPermission() === "granted");
      } catch {
        // ignore
      }
    })();
  }, [promptOpen]);

  if (!showSection) return null;

  async function patch(update: Partial<AgentPrefs>) {
    const next = { ...prefs, ...update };
    setPrefs(next);
    try {
      await fetch("/api/notifications/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(update),
      });
    } catch (err) {
      console.error("[settings] update failed", err);
    }
  }

  function togglePriority(n: NutrientKey) {
    const has = prefs.nutrientPriorities.includes(n);
    const nextList = has
      ? prefs.nutrientPriorities.filter((x) => x !== n)
      : [...prefs.nutrientPriorities, n];
    patch({ nutrientPriorities: nextList });
  }

  async function handleDisablePush() {
    await unsubscribeFromPush();
    setPushOptedIn(false);
  }

  if (!hasAccess) {
    return (
      <SettingsList label="Pregnancy nutrition agent">
        <button
          type="button"
          onClick={() => setPaywallOpen(true)}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left transition active:bg-stone-50"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-lilac-100 text-lilac-400">
              <Sparkles size={18} />
            </div>
            <div>
              <p className="text-sm font-medium text-stone-900">Daily nutrition coach</p>
              <p className="text-xs text-stone-500">
                Proactive alerts when you&apos;re low on key nutrients
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
            <Lock size={10} /> PLUS
          </span>
        </button>
        <Paywall
          open={paywallOpen}
          onClose={() => setPaywallOpen(false)}
          reason="Get a daily heads-up if your nutrition is missing the mark for your trimester."
          initialTier="plus"
        />
      </SettingsList>
    );
  }

  if (!loaded) {
    return (
      <SettingsList label="Pregnancy nutrition agent">
        <div className="px-4 py-4 text-sm text-stone-500">Loading…</div>
      </SettingsList>
    );
  }

  return (
    <>
      <SettingsList label="Pregnancy nutrition agent">
        <SettingsToggle
          icon={<Sparkles size={18} />}
          tint="bg-lilac-100 text-lilac-400"
          label="Daily nutrition check"
          description="Each morning we look at yesterday and ping you if gaps appear"
          checked={prefs.dailyCheckEnabled}
          onChange={(v) => patch({ dailyCheckEnabled: v })}
        />

        {prefs.dailyCheckEnabled && (
          <>
            <div className="px-4 py-3">
              <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-stone-500">
                Check time (UTC, hour)
              </div>
              <select
                value={prefs.checkTimeUtc}
                onChange={(e) => patch({ checkTimeUtc: Number(e.target.value) })}
                className="w-full rounded-xl border border-stone-200 bg-cream-50 px-3 py-2 text-sm font-medium text-stone-900 focus:border-lilac-300 focus:outline-none focus:ring-2 focus:ring-lilac-200"
              >
                {Array.from({ length: 24 }).map((_, h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, "0")}:00 UTC
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-stone-500">
                00:00 UTC = 08:00 in Hong Kong.
              </p>
            </div>

            <div className="px-4 py-3">
              <div className="mb-2 text-[11px] font-medium uppercase tracking-wide text-stone-500">
                Nutrients to watch
              </div>
              <div className="flex flex-wrap gap-2">
                {PRIORITY_CHOICES.map((n) => {
                  const on = prefs.nutrientPriorities.includes(n);
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => togglePriority(n)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        on
                          ? "bg-lilac-300 text-white"
                          : "border border-stone-200 text-stone-700 hover:bg-stone-50"
                      }`}
                    >
                      {NUTRIENT_LABEL[n]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="px-4 py-3">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wide text-stone-500">
                  Alert threshold
                </span>
                <span className="text-xs font-semibold text-lilac-400">
                  &lt; {prefs.alertThreshold}% of target
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={100}
                step={5}
                value={prefs.alertThreshold}
                onChange={(e) => patch({ alertThreshold: Number(e.target.value) })}
                className="w-full accent-lilac-400"
              />
            </div>

            <div className="border-t border-stone-100 px-4 py-3">
              <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-stone-500">
                Shopping region
              </div>
              <select
                value={user?.region ?? "unknown"}
                onChange={async (e) => {
                  const region = e.target.value as Region;
                  if (user) {
                    saveUser({ ...user, region });
                  }
                  await fetch("/api/profiles/region", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ region }),
                  });
                }}
                className="w-full rounded-xl border border-stone-200 bg-cream-50 px-3 py-2 text-sm font-medium text-stone-900 focus:border-lilac-300 focus:outline-none focus:ring-2 focus:ring-lilac-200"
              >
                {(["hk", "tw", "sg", "my", "th", "jp", "kr", "unknown"] as Region[]).map((r) => (
                  <option key={r} value={r}>
                    {REGION_LABEL[r]}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-stone-500">
                Drives which marketplace we link to for food recommendations.
                Only Hong Kong (HKTVmall) is live today — other regions coming soon.
              </p>
            </div>

            <div className="border-t border-stone-100 px-4 py-3">
              {pushOptedIn ? (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-stone-900">
                      Push notifications enabled
                    </p>
                    <p className="text-xs text-stone-500">
                      You&apos;ll receive alerts on this device.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDisablePush}
                    className="rounded-full border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                  >
                    Disable
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-stone-900">
                      Enable push notifications
                    </p>
                    <p className="text-xs text-stone-500">
                      Required to actually receive the daily check.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPromptOpen(true)}
                    className="rounded-full bg-lilac-300 px-3 py-1.5 text-xs font-semibold text-white shadow-sm"
                  >
                    Enable
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </SettingsList>

      <NotificationPrompt
        open={promptOpen}
        onClose={() => setPromptOpen(false)}
        source="settings"
      />
    </>
  );
}

function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-medium text-stone-500">
        {label}
      </span>
      <input
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-stone-200 bg-cream-50 px-3 py-2 text-sm font-medium text-stone-900 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
      />
    </label>
  );
}
