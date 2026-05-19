"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { AppShell } from "@/components/AppShell";

/** Consistent header + back link for any /settings/<sub> page. */
export function SettingsSubPage({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <AppShell>
      <div className="space-y-5">
        <Link
          href="/settings"
          className="inline-flex items-center gap-1 text-sm font-medium text-stone-600 hover:text-stone-900"
        >
          <ChevronLeft size={16} /> Settings
        </Link>
        <div>
          <h1 className="font-display text-2xl font-semibold text-stone-900">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1 text-sm text-stone-500">{subtitle}</p>
          )}
        </div>
        {children}
      </div>
    </AppShell>
  );
}
