"use client";

import { useState } from "react";
import { Bell, Coffee, Sun, BarChart3, Moon, Lock } from "lucide-react";
import { SettingsSubPage } from "@/components/settings/SubPageShell";
import { SettingsList } from "@/components/settings/SettingsList";
import { SettingsToggle } from "@/components/settings/SettingsToggle";
import { Paywall } from "@/components/Paywall";
import { usePreferences, updatePreferences } from "@/lib/preferences";
import { useUser } from "@/lib/hooks";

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
