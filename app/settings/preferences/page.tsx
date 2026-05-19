"use client";

import { Sun, Moon, Smartphone, Languages, Ruler, Globe } from "lucide-react";
import { SettingsSubPage } from "@/components/settings/SubPageShell";
import { SettingsList } from "@/components/settings/SettingsList";
import {
  type Theme,
  usePreferences,
  updatePreferences,
} from "@/lib/preferences";
import { useUser } from "@/lib/hooks";
import { saveUser } from "@/lib/storage";
import { detectTimezone } from "@/lib/utils";

export default function PreferencesPage() {
  return (
    <SettingsSubPage title="App preferences" subtitle="How Nibble looks and behaves">
      <Body />
    </SettingsSubPage>
  );
}

function Body() {
  const prefs = usePreferences();
  const user = useUser();

  return (
    <>
      {/* Theme */}
      <SettingsList label="Theme">
        <div className="grid grid-cols-3 gap-2 p-3">
          {(
            [
              { value: "light", label: "Light", icon: <Sun size={16} /> },
              { value: "dark", label: "Dark", icon: <Moon size={16} /> },
              { value: "auto", label: "Auto", icon: <Smartphone size={16} /> },
            ] as { value: Theme; label: string; icon: React.ReactNode }[]
          ).map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => updatePreferences({ theme: t.value })}
              className={`flex flex-col items-center gap-1.5 rounded-xl px-3 py-3 text-sm font-medium transition ${
                prefs.theme === t.value
                  ? "bg-peach-100 text-peach-600 ring-2 ring-peach-300"
                  : "bg-cream-50 text-stone-700 ring-1 ring-stone-200"
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
        <p className="px-4 pb-3 text-[11px] text-stone-500">
          Dark mode coming soon — currently displays in light theme.
        </p>
      </SettingsList>

      {/* Language */}
      <SettingsList label="Language">
        <div className="flex items-center gap-3 p-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-500">
            <Languages size={18} />
          </div>
          <select
            value={prefs.language}
            onChange={(e) =>
              updatePreferences({ language: e.target.value as "en" })
            }
            disabled
            className="flex-1 rounded-xl border border-stone-200 bg-cream-50 px-3 py-2 text-sm font-medium text-stone-900 disabled:opacity-80"
          >
            <option value="en">English</option>
          </select>
        </div>
        <p className="px-4 pb-3 text-[11px] text-stone-500">
          More languages coming soon.
        </p>
      </SettingsList>

      {/* Units */}
      <SettingsList label="Units">
        <div className="flex items-center gap-3 p-3">
          <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-mint-100 text-mint-500">
            <Ruler size={18} />
          </div>
          <div className="grid flex-1 grid-cols-2 gap-2">
            {(["metric", "imperial"] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => {
                  if (!user) return;
                  saveUser({ ...user, unitSystem: u });
                }}
                className={`rounded-xl px-3 py-2 text-sm font-medium capitalize transition ${
                  user?.unitSystem === u
                    ? "bg-peach-100 text-peach-600 ring-2 ring-peach-300"
                    : "bg-cream-50 text-stone-700 ring-1 ring-stone-200"
                }`}
              >
                {u} {u === "metric" ? "(kg/cm)" : "(lb/in)"}
              </button>
            ))}
          </div>
        </div>
      </SettingsList>

      {/* Time zone */}
      <SettingsList label="Time zone">
        <div className="flex items-center gap-3 p-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-lilac-100 text-lilac-300">
            <Globe size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-stone-900">
              {user?.timezone ?? "Unknown"}
            </p>
            <button
              type="button"
              onClick={() => {
                if (!user) return;
                saveUser({ ...user, timezone: detectTimezone() });
              }}
              className="mt-0.5 text-xs font-medium text-peach-600"
            >
              Auto-detect
            </button>
          </div>
        </div>
      </SettingsList>
    </>
  );
}
