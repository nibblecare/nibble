"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  User,
  Mail,
  LogOut,
  Trash2,
  AlertTriangle,
  Link as LinkIcon,
  Save,
} from "lucide-react";
import { SettingsSubPage } from "@/components/settings/SubPageShell";
import { SettingsList } from "@/components/settings/SettingsList";
import { SettingsItem } from "@/components/settings/SettingsItem";
import { useUser } from "@/lib/hooks";
import { clearUser, saveUser } from "@/lib/storage";

export default function AccountPage() {
  return (
    <SettingsSubPage
      title="Account"
      subtitle="Manage your sign-in and account data"
    >
      <Body />
    </SettingsSubPage>
  );
}

function Body() {
  const router = useRouter();
  const user = useUser();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [saved, setSaved] = useState(false);

  if (!user) return null;

  function startEdit() {
    if (!user) return;
    setDraftName(user.displayName ?? "");
    setEditing(true);
  }

  function saveName() {
    if (!user) return;
    saveUser({ ...user, displayName: draftName.trim() });
    setEditing(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 1200);
  }

  async function signOut() {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("nibble:signed_out", "1");
    }
    // Clear localStorage (babies, foods, growth) so a different user
    // signing in next doesn't inherit the previous user's state.
    clearUser();
    // Clear the Supabase auth cookie server-side.
    try {
      await fetch("/auth/logout", { method: "POST" });
    } catch {
      // ignore network errors — local state is already cleared
    }
    if (typeof window !== "undefined") {
      window.location.href = "/";
    } else {
      router.push("/");
    }
  }

  function deleteAccount() {
    if (confirmText.trim().toUpperCase() !== "DELETE") return;
    clearUser();
    router.push("/");
  }

  return (
    <>
      <SettingsList label="Your info">
        {editing ? (
          <div className="flex items-center gap-3 px-4 py-3.5">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-peach-100 text-peach-600">
              <User size={18} />
            </div>
            <input
              autoFocus
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-stone-200 bg-cream-50 px-3 py-2 text-sm text-stone-900 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
            />
            <button
              type="button"
              onClick={saveName}
              className="rounded-xl bg-peach-500 px-3 py-2 text-xs font-semibold text-white"
            >
              <Save size={14} />
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-xs text-stone-500"
            >
              Cancel
            </button>
          </div>
        ) : (
          <SettingsItem
            icon={<User size={18} />}
            tint="bg-peach-100 text-peach-600"
            label="Display name"
            value={saved ? "Saved!" : user.displayName ?? "—"}
            onClick={startEdit}
          />
        )}
        <SettingsItem
          icon={<Mail size={18} />}
          tint="bg-sky-100 text-sky-500"
          label="Email"
          value={user.email}
        />
      </SettingsList>

      <SettingsList label="Connected accounts">
        <div className="flex items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
              <LinkIcon size={18} />
            </div>
            <div>
              <p className="text-sm font-medium text-stone-900">Google</p>
              <p className="text-xs text-stone-500">{user.email}</p>
            </div>
          </div>
          <span className="rounded-full bg-mint-100 px-2.5 py-0.5 text-[10px] font-semibold text-mint-500">
            Linked
          </span>
        </div>
      </SettingsList>

      <SettingsList label="Session">
        <SettingsItem
          icon={<LogOut size={18} />}
          tint="bg-stone-100 text-stone-700"
          label="Sign out"
          value="Keeps your data"
          onClick={signOut}
        />
      </SettingsList>

      {/* Danger zone */}
      <div className="rounded-3xl bg-red-50 p-4 ring-1 ring-red-200">
        <div className="mb-3 flex items-start gap-2">
          <AlertTriangle
            size={16}
            className="mt-0.5 flex-shrink-0 text-red-600"
          />
          <div>
            <p className="font-semibold text-red-800">Danger zone</p>
            <p className="mt-0.5 text-xs text-red-700">
              Deleting your account permanently removes your profile, baby
              data, food logs, growth measurements, and Pro plan.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-red-600 py-3 font-semibold text-white shadow-sm transition hover:bg-red-700"
        >
          <Trash2 size={14} /> Delete account
        </button>
      </div>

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
              Are you absolutely sure?
            </h3>
            <p className="mt-2 text-sm text-stone-600">
              This wipes <strong>{user.babies[0]?.name || "your baby"}'s</strong>{" "}
              profile (and all other profiles you've added) and every food,
              feeding, and growth entry. This cannot be undone.
            </p>

            <label className="mt-4 block">
              <span className="mb-1 block text-xs font-medium text-stone-600">
                Type <span className="font-mono font-bold">DELETE</span> to confirm
              </span>
              <input
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="DELETE"
                className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 font-mono uppercase tracking-wider text-stone-900 placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-stone-400 focus:border-red-300 focus:outline-none focus:ring-2 focus:ring-red-200"
              />
            </label>

            <div className="mt-5 flex gap-3">
              <button
                onClick={() => {
                  setConfirmDelete(false);
                  setConfirmText("");
                }}
                className="flex-1 rounded-full bg-stone-100 py-3 font-medium text-stone-700"
              >
                Cancel
              </button>
              <button
                onClick={deleteAccount}
                disabled={confirmText.trim().toUpperCase() !== "DELETE"}
                className="flex-1 rounded-full bg-red-600 py-3 font-semibold text-white shadow-md disabled:opacity-50"
              >
                Delete account
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
