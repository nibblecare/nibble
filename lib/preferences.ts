"use client";

import { useEffect, useState } from "react";

/**
 * App-wide preferences (theme, notifications, etc.) persisted to localStorage.
 * Kept separate from UserProfile so prefs apply per-device, not per-account.
 */

export type Theme = "light" | "dark" | "auto";
export type Language = "en";

export interface AppPreferences {
  theme: Theme;
  language: Language;
  notifications: {
    mealReminders: boolean;
    mealTimes: { breakfast: string; lunch: string; dinner: string };
    dailySummary: boolean;
    dailySummaryTime: string;
    weeklyReport: boolean;
    quietHours: { enabled: boolean; start: string; end: string };
  };
  analyticsConsent: boolean;
}

const DEFAULT: AppPreferences = {
  theme: "auto",
  language: "en",
  notifications: {
    mealReminders: false,
    mealTimes: { breakfast: "08:00", lunch: "12:00", dinner: "18:00" },
    dailySummary: false,
    dailySummaryTime: "20:00",
    weeklyReport: false,
    quietHours: { enabled: true, start: "22:00", end: "07:00" },
  },
  analyticsConsent: false,
};

const KEY = "nibble:preferences";

function isClient() {
  return typeof window !== "undefined";
}

export function getPreferences(): AppPreferences {
  if (!isClient()) return DEFAULT;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    // shallow merge to absorb new defaults across versions
    return {
      ...DEFAULT,
      ...parsed,
      notifications: { ...DEFAULT.notifications, ...(parsed.notifications ?? {}) },
    };
  } catch {
    return DEFAULT;
  }
}

export function savePreferences(prefs: AppPreferences): void {
  if (!isClient()) return;
  localStorage.setItem(KEY, JSON.stringify(prefs));
  window.dispatchEvent(
    new CustomEvent("nibble:storage", { detail: { key: KEY } }),
  );
}

type PreferencesPatch = {
  theme?: Theme;
  language?: Language;
  notifications?: Partial<AppPreferences["notifications"]>;
  analyticsConsent?: boolean;
};

export function updatePreferences(patch: PreferencesPatch): void {
  const current = getPreferences();
  const next: AppPreferences = {
    ...current,
    ...(patch.theme !== undefined && { theme: patch.theme }),
    ...(patch.language !== undefined && { language: patch.language }),
    ...(patch.analyticsConsent !== undefined && {
      analyticsConsent: patch.analyticsConsent,
    }),
    notifications: { ...current.notifications, ...(patch.notifications ?? {}) },
  };
  savePreferences(next);
}

/** Hook: live-updating preferences. */
export function usePreferences(): AppPreferences {
  const [prefs, setPrefs] = useState<AppPreferences>(DEFAULT);
  useEffect(() => {
    setPrefs(getPreferences());
    const handler = () => setPrefs(getPreferences());
    window.addEventListener("nibble:storage", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("nibble:storage", handler);
      window.removeEventListener("storage", handler);
    };
  }, []);
  return prefs;
}

/** Short human-readable summary of enabled notifications. */
export function notificationSummary(p: AppPreferences): string {
  const enabled: string[] = [];
  if (p.notifications.mealReminders) enabled.push("Meal reminders");
  if (p.notifications.dailySummary) enabled.push("Daily summary");
  if (p.notifications.weeklyReport) enabled.push("Weekly report");
  if (enabled.length === 0) return "Off";
  if (enabled.length === 1) return enabled[0];
  return `${enabled.length} enabled`;
}
