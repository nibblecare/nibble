"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Download,
  BarChart3,
  Trash2,
  Shield,
  AlertTriangle,
} from "lucide-react";
import { SettingsSubPage } from "@/components/settings/SubPageShell";
import { SettingsList } from "@/components/settings/SettingsList";
import { SettingsItem } from "@/components/settings/SettingsItem";
import { SettingsToggle } from "@/components/settings/SettingsToggle";
import { usePreferences, updatePreferences } from "@/lib/preferences";

export default function PrivacyPage() {
  return (
    <SettingsSubPage
      title="Privacy & data"
      subtitle="You control your baby's data"
    >
      <Body />
    </SettingsSubPage>
  );
}

function Body() {
  const prefs = usePreferences();
  const [confirmDelete, setConfirmDelete] = useState(false);

  function exportData() {
    if (typeof window === "undefined") return;
    const data = {
      user: localStorage.getItem("nibble:user"),
      foods: localStorage.getItem("nibble:foods"),
      feedings: localStorage.getItem("nibble:feedings"),
      growth: localStorage.getItem("nibble:growth"),
      preferences: localStorage.getItem("nibble:preferences"),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nibble-export-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function deleteDataOnly() {
    if (typeof window === "undefined") return;
    localStorage.removeItem("nibble:foods");
    localStorage.removeItem("nibble:feedings");
    localStorage.removeItem("nibble:growth");
    localStorage.removeItem("nibble:usage");
    window.dispatchEvent(new CustomEvent("nibble:storage"));
    setConfirmDelete(false);
  }

  return (
    <>
      <SettingsList label="Your data">
        <SettingsItem
          icon={<Download size={18} />}
          tint="bg-sky-100 text-sky-500"
          label="Export my data"
          value="JSON"
          onClick={exportData}
        />
        <SettingsToggle
          icon={<BarChart3 size={18} />}
          tint="bg-mint-100 text-mint-500"
          label="Anonymous analytics"
          description="Help us improve Nibble — no personal info shared"
          checked={prefs.analyticsConsent}
          onChange={(v) => updatePreferences({ analyticsConsent: v })}
        />
      </SettingsList>

      <SettingsList label="Privacy">
        <SettingsItem
          icon={<Shield size={18} />}
          tint="bg-lilac-100 text-lilac-300"
          label="Privacy Policy"
          href="/privacy"
        />
      </SettingsList>

      {/* Danger zone */}
      <SettingsList label="Danger zone">
        <SettingsItem
          icon={<Trash2 size={18} />}
          tint="bg-red-50 text-red-600"
          label="Delete tracking data"
          value="Keeps account"
          destructive
          onClick={() => setConfirmDelete(true)}
        />
      </SettingsList>

      <p className="px-2 text-center text-xs text-stone-500">
        Want to delete your entire account?{" "}
        <Link href="/settings/account" className="font-medium text-peach-600">
          Go to Account →
        </Link>
      </p>

      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-6"
          onClick={() => setConfirmDelete(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md animate-slide-up rounded-t-3xl bg-white p-6 sm:rounded-3xl"
          >
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
              <AlertTriangle size={22} />
            </div>
            <h3 className="font-display text-xl font-semibold text-stone-900">
              Delete tracking data?
            </h3>
            <p className="mt-2 text-sm text-stone-600">
              This permanently removes every food, feeding, and growth entry on
              this device. Your account, baby profile, and plan are kept.
            </p>
            <div className="mt-5 flex gap-3">
              <button
                onClick={() => setConfirmDelete(false)}
                className="flex-1 rounded-full bg-stone-100 py-3 font-medium text-stone-700"
              >
                Cancel
              </button>
              <button
                onClick={deleteDataOnly}
                className="flex-1 rounded-full bg-red-600 py-3 font-semibold text-white shadow-md"
              >
                Delete data
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
