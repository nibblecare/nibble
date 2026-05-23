"use client";

import {
  BookOpen,
  Mail,
  Bug,
  Sparkles,
  Database,
  FileText,
  Shield,
  Stethoscope,
} from "lucide-react";
import { SettingsSubPage } from "@/components/settings/SubPageShell";
import { SettingsList } from "@/components/settings/SettingsList";
import { SettingsItem } from "@/components/settings/SettingsItem";

const APP_VERSION = "0.1.0";

export default function HelpPage() {
  return (
    <SettingsSubPage
      title="Help & about"
      subtitle="Get answers, contact us, see what's new"
    >
      <Body />
    </SettingsSubPage>
  );
}

function Body() {
  const bugMailto = `mailto:support@nibble.app?subject=${encodeURIComponent(
    `[Bug report] Nibble v${APP_VERSION}`,
  )}&body=${encodeURIComponent(
    `Describe what happened:\n\n\nWhat did you expect?\n\n\nSteps to reproduce:\n1.\n2.\n3.\n\n— App version: ${APP_VERSION}`,
  )}`;
  const contactMailto = "mailto:hello@nibble.app";

  return (
    <>
      <SettingsList label="Support">
        <SettingsItem
          icon={<BookOpen size={18} />}
          tint="bg-peach-100 text-peach-600"
          label="FAQ"
          value="Common questions"
          onClick={() => alert("FAQ coming soon")}
        />
        <SettingsItem
          icon={<Mail size={18} />}
          tint="bg-sky-100 text-sky-500"
          label="Contact us"
          value="hello@nibble.app"
          onClick={() => {
            window.location.href = contactMailto;
          }}
        />
        <SettingsItem
          icon={<Bug size={18} />}
          tint="bg-red-50 text-red-600"
          label="Report a bug"
          onClick={() => {
            window.location.href = bugMailto;
          }}
        />
      </SettingsList>

      <SettingsList label="Trust">
        <SettingsItem
          icon={<Database size={18} />}
          tint="bg-mint-100 text-mint-500"
          label="Data sources"
          onClick={() =>
            alert(
              "Nibble uses:\n• WHO Complementary Feeding Guidelines (2023)\n• WHO/FAO Joint Expert Consultation on Vitamins & Minerals\n• WHO/IOM Pregnancy Nutrition Reference Intakes\n• USDA FoodData Central\n• Curated baby & pregnancy food database (hand-picked entries)\n• Best-in-class AI for food identification, nutrition estimation, chat, and image/video analysis",
            )
          }
        />
        <SettingsItem
          icon={<Stethoscope size={18} />}
          tint="bg-amber-100 text-amber-700"
          label="Medical disclaimer"
          href="/disclaimer"
        />
        <SettingsItem
          icon={<FileText size={18} />}
          tint="bg-stone-100 text-stone-600"
          label="Terms of Service"
          href="/terms"
        />
        <SettingsItem
          icon={<Shield size={18} />}
          tint="bg-lilac-100 text-lilac-300"
          label="Privacy Policy"
          href="/privacy"
        />
      </SettingsList>

      <SettingsList label="About">
        <SettingsItem
          icon={<Sparkles size={18} />}
          tint="bg-peach-100 text-peach-600"
          label="What's new"
          value="Coming soon"
        />
        <div className="flex items-center justify-between px-4 py-3.5">
          <span className="text-sm font-medium text-stone-900">App version</span>
          <span className="font-mono text-sm text-stone-500">
            v{APP_VERSION}
          </span>
        </div>
      </SettingsList>

      <p className="px-2 text-center text-xs text-stone-400">
        Made with 🍼 for parents and the little ones they love.
      </p>
    </>
  );
}
