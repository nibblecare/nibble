"use client";

import Link from "next/link";
import { useState } from "react";
import { Baby, Plus, ChevronRight, Check, Trash2, Lock, Heart } from "lucide-react";
import { SettingsSubPage } from "@/components/settings/SubPageShell";
import { Paywall } from "@/components/Paywall";
import { useUser, useBabies, useActiveBaby } from "@/lib/hooks";
import { setActiveBabyId, deleteBabyProfile } from "@/lib/storage";
import {
  canAddProfile,
  hasPregnancyData,
  PROFILE_LIMITS,
  type PlanType,
} from "@/lib/types";
import { formatBabyAge, formatGestationalAge } from "@/lib/utils";

/**
 * /settings/baby — Manage profiles.
 *
 * Lists every profile the user has. Each row shows the name, age, and
 * an indicator if it's currently active. Tapping a row opens that
 * profile's edit page. Long-press / trash-icon prompts deletion.
 */
export default function BabyManagerPage() {
  return (
    <SettingsSubPage
      title="Profiles"
      subtitle="Manage every baby or pregnancy you track"
    >
      <BabyManager />
    </SettingsSubPage>
  );
}

function BabyManager() {
  const user = useUser();
  const babies = useBabies();
  const active = useActiveBaby();
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  if (!user) return null;

  const tier = user.planType as PlanType;
  const cap = PROFILE_LIMITS[tier];
  const capLabel = cap === Infinity ? "Unlimited" : String(cap);
  const canAdd = canAddProfile(tier, babies.length);
  const upsellTier: PlanType = tier === "free" ? "plus" : "pro";

  function makeActive(id: string) {
    setActiveBabyId(id);
  }

  function confirmDelete(id: string) {
    setConfirmDeleteId(id);
  }

  function performDelete(id: string) {
    deleteBabyProfile(id);
    setConfirmDeleteId(null);
  }

  return (
    <>
      <section className="rounded-3xl bg-white p-2 shadow-sm ring-1 ring-stone-100">
        <ul className="divide-y divide-stone-100">
          {babies.map((b) => {
            const isActive = active?.id === b.id;
            const isPreg = hasPregnancyData(b);
            const ageOrWeeks = isPreg
              ? formatGestationalAge({
                  dueDate: b.dueDate,
                  lmp: b.lastMenstrualPeriod,
                })
              : b.birthdate
                ? formatBabyAge(b.birthdate)
                : "No birthdate";
            return (
              <li key={b.id} className="group">
                <div className="flex items-center gap-3 px-3 py-3">
                  <Link
                    href={`/settings/baby/${b.id}`}
                    className="flex min-w-0 flex-1 items-center gap-3"
                  >
                    <div
                      className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full ${
                        isActive
                          ? isPreg
                            ? "bg-lilac-400 text-white"
                            : "bg-peach-500 text-white"
                          : "bg-stone-100 text-stone-500"
                      }`}
                    >
                      {isPreg ? <Heart size={20} /> : <Baby size={20} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 truncate font-medium text-stone-900">
                        {b.name || "Unnamed"}
                        {isActive && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-mint-100 px-2 py-0.5 text-[10px] font-semibold text-mint-700">
                            <Check size={10} /> Active
                          </span>
                        )}
                        {isPreg && !isActive && (
                          <span className="rounded-full bg-lilac-100 px-2 py-0.5 text-[10px] font-semibold text-lilac-500">
                            Pregnancy
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-stone-500">
                        {ageOrWeeks}
                        {!isPreg &&
                          b.allergies.length > 0 &&
                          ` · ${b.allergies.length} allergen${b.allergies.length === 1 ? "" : "s"}`}
                      </p>
                    </div>
                    <ChevronRight
                      size={18}
                      className="flex-shrink-0 text-stone-300"
                    />
                  </Link>
                  <div className="flex flex-shrink-0 items-center gap-1">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => makeActive(b.id)}
                        className="rounded-full px-2.5 py-1 text-xs font-medium text-peach-600 hover:bg-peach-50"
                      >
                        Activate
                      </button>
                    )}
                    {babies.length > 1 && (
                      <button
                        type="button"
                        onClick={() => confirmDelete(b.id)}
                        aria-label={`Delete ${b.name || "profile"}`}
                        className="rounded-full p-1.5 text-stone-300 transition hover:bg-red-50 hover:text-red-500"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Add profile CTA */}
      {canAdd ? (
        <Link
          href="/settings/baby/new"
          className="flex w-full items-center justify-center gap-2 rounded-full bg-peach-500 px-5 py-3 font-semibold text-white shadow-md transition hover:bg-peach-600"
        >
          <Plus size={16} /> Add another profile
        </Link>
      ) : (
        <button
          type="button"
          onClick={() => setPaywallOpen(true)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-peach-100 via-cream-50 to-mint-100 p-4 text-sm font-medium text-stone-700 ring-1 ring-peach-200 transition hover:from-peach-200"
        >
          <Lock size={14} className="text-peach-600" />
          {tier === "free"
            ? "Upgrade to Plus to add more profiles"
            : `Upgrade to Pro for unlimited profiles`}
        </button>
      )}

      <p className="px-2 text-center text-xs text-stone-500">
        {babies.length} of {capLabel} profiles · {tier === "free" ? "Free" : tier === "plus" ? "Plus" : "Pro"} plan
      </p>

      {/* Delete confirmation modal */}
      {confirmDeleteId && (
        <DeleteConfirmModal
          name={
            babies.find((b) => b.id === confirmDeleteId)?.name || "this profile"
          }
          onCancel={() => setConfirmDeleteId(null)}
          onConfirm={() => performDelete(confirmDeleteId)}
        />
      )}

      <Paywall
        open={paywallOpen}
        onClose={() => setPaywallOpen(false)}
        initialTier={upsellTier}
        reason={
          tier === "free"
            ? "Tracking multiple babies is a Plus feature."
            : `You're using all ${PROFILE_LIMITS.plus} Plus profiles.`
        }
      />
    </>
  );
}

function DeleteConfirmModal({
  name,
  onCancel,
  onConfirm,
}: {
  name: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm animate-slide-up rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl"
      >
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
          <Trash2 size={22} />
        </div>
        <h3 className="font-display text-xl font-semibold text-stone-900">
          Delete {name}'s profile?
        </h3>
        <p className="mt-2 text-sm text-stone-600">
          This removes the profile and every meal, feeding, and growth entry
          logged against it. This cannot be undone.
        </p>
        <div className="mt-5 flex gap-2">
          <button
            onClick={onCancel}
            className="flex-1 rounded-full bg-stone-100 py-3 font-semibold text-stone-700 transition hover:bg-stone-200"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 rounded-full bg-red-500 py-3 font-semibold text-white shadow-md transition hover:bg-red-600"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
