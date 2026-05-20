"use client";

import { useState } from "react";
import Link from "next/link";
import { Baby, Check, ChevronDown, Heart, Plus, Sparkles, X } from "lucide-react";
import { useBabies, useActiveBaby, useUser } from "@/lib/hooks";
import { setActiveBabyId } from "@/lib/storage";
import {
  canAddProfile,
  hasPregnancyData,
  PROFILE_LIMITS,
  type BabyProfile,
  type PlanType,
} from "@/lib/types";
import { formatBabyAge, formatGestationalAge } from "@/lib/utils";
import { Paywall } from "@/components/Paywall";

/**
 * Header pill showing the active profile. Tap to open a bottom sheet that
 * lists all profiles + an "+ Add another profile" entry that's gated by
 * tier (free=1, plus=4, pro=∞).
 *
 * Mount on every page that displays per-baby data (dashboard, history,
 * growth, AI). The component renders nothing if the user has fewer than
 * one profile (pre-onboarding) — caller doesn't need to guard.
 */
export function ProfileSwitcher() {
  const user = useUser();
  const babies = useBabies();
  const active = useActiveBaby();
  const [open, setOpen] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);

  if (!user || !active) return null;

  const tier = user.planType as PlanType;
  const profileCount = babies.length;
  const canAdd = canAddProfile(tier, profileCount);
  const upsellTier: PlanType = tier === "free" ? "plus" : "pro";

  function pick(id: string) {
    setActiveBabyId(id);
    setOpen(false);
  }

  function handleAdd() {
    if (canAdd) {
      // Future commit: /settings/baby/new flow. For now, settings/baby
      // edits the active profile — the add-flow page is a follow-up.
      window.location.href = "/settings/baby/new";
      return;
    }
    setOpen(false);
    setPaywallOpen(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Active profile: ${active.name}. Tap to switch.`}
        className="inline-flex max-w-full items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm font-medium text-stone-800 shadow-sm ring-1 ring-stone-200 transition hover:bg-stone-50 active:scale-[0.98]"
      >
        {hasPregnancyData(active) ? (
          <Heart size={14} className="flex-shrink-0 text-lilac-400" />
        ) : (
          <Baby size={14} className="flex-shrink-0 text-peach-500" />
        )}
        <span className="truncate">{active.name || "Baby"}</span>
        <ChevronDown size={14} className="flex-shrink-0 text-stone-400" />
      </button>

      {open && (
        <ProfileSheet
          babies={babies}
          activeId={active.id}
          tier={tier}
          canAdd={canAdd}
          onPick={pick}
          onAdd={handleAdd}
          onClose={() => setOpen(false)}
        />
      )}

      <Paywall
        open={paywallOpen}
        onClose={() => setPaywallOpen(false)}
        initialTier={upsellTier}
        reason={
          tier === "free"
            ? "Tracking multiple babies is a Plus feature. Upgrade to add up to 4 profiles."
            : `You're using all ${PROFILE_LIMITS.plus} Plus profiles. Pro removes the cap.`
        }
      />
    </>
  );
}

// ============================================================
// Bottom sheet
// ============================================================

function ProfileSheet({
  babies,
  activeId,
  tier,
  canAdd,
  onPick,
  onAdd,
  onClose,
}: {
  babies: BabyProfile[];
  activeId: string;
  tier: PlanType;
  canAdd: boolean;
  onPick: (id: string) => void;
  onAdd: () => void;
  onClose: () => void;
}) {
  const cap =
    PROFILE_LIMITS[tier] === Infinity ? "Unlimited" : String(PROFILE_LIMITS[tier]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md animate-slide-up overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-stone-900">
              Switch profile
            </h2>
            <p className="text-xs text-stone-500">
              {babies.length} of {cap} profiles · {tier === "free" ? "Free" : tier === "plus" ? "Plus" : "Pro"} plan
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-600"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Profile list */}
        <ul className="max-h-[55vh] overflow-y-auto">
          {babies.map((b) => {
            const isActive = b.id === activeId;
            return (
              <li key={b.id}>
                <button
                  type="button"
                  onClick={() => onPick(b.id)}
                  className={`flex w-full items-center gap-3 px-5 py-3.5 text-left transition ${
                    isActive ? "bg-peach-50" : "hover:bg-stone-50"
                  }`}
                >
                  {(() => {
                    const isPreg = hasPregnancyData(b);
                    return (
                      <>
                        <div
                          className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${
                            isActive
                              ? isPreg
                                ? "bg-lilac-400 text-white"
                                : "bg-peach-500 text-white"
                              : "bg-stone-100 text-stone-500"
                          }`}
                        >
                          {isPreg ? <Heart size={18} /> : <Baby size={18} />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-stone-900">
                            {b.name || "Unnamed"}
                          </p>
                          <p className="truncate text-xs text-stone-500">
                            {isPreg
                              ? formatGestationalAge({
                                  dueDate: b.dueDate,
                                  lmp: b.lastMenstrualPeriod,
                                })
                              : b.birthdate
                                ? formatBabyAge(b.birthdate)
                                : "No birthdate"}
                          </p>
                        </div>
                      </>
                    );
                  })()}
                  {isActive && (
                    <Check size={18} className="flex-shrink-0 text-peach-500" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        {/* Add profile entry */}
        <div className="border-t border-stone-100">
          {canAdd ? (
            <Link
              href="/settings/baby/new"
              onClick={onClose}
              className="flex items-center gap-3 px-5 py-4 transition hover:bg-stone-50"
            >
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-mint-100 text-mint-600">
                <Plus size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-stone-900">Add another profile</p>
                <p className="text-xs text-stone-500">
                  Another baby or a pregnancy
                </p>
              </div>
            </Link>
          ) : (
            <button
              type="button"
              onClick={onAdd}
              className="flex w-full items-center gap-3 px-5 py-4 text-left transition hover:bg-stone-50"
            >
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-500">
                <Sparkles size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-stone-900">
                  Add another profile
                </p>
                <p className="text-xs text-stone-500">
                  {tier === "free"
                    ? "Upgrade to Plus to track up to 4 profiles"
                    : `Upgrade to Pro for unlimited profiles`}
                </p>
              </div>
              <span className="rounded-full bg-stone-900 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                {tier === "free" ? "Plus" : "Pro"}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
