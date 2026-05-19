"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  loadGoogleScript,
  getGoogleClientId,
  isGoogleConfigured,
  decodeGoogleJwt,
  DEMO_GOOGLE_ACCOUNTS,
  type GoogleUserInfo,
} from "@/lib/google-auth";

interface GoogleSdkResponse {
  credential: string;
}

interface GoogleSdk {
  accounts: {
    id: {
      initialize: (config: {
        client_id: string;
        callback: (response: GoogleSdkResponse) => void;
      }) => void;
      prompt: (cb?: (notif: { isNotDisplayed?: () => boolean }) => void) => void;
    };
  };
}

export function GoogleSignInButton({
  mode,
  onSuccess,
}: {
  mode: "signin" | "signup";
  onSuccess: (user: GoogleUserInfo) => void;
}) {
  const configured = isGoogleConfigured();
  const [demoOpen, setDemoOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  // Initialize real Google SDK (when configured)
  useEffect(() => {
    if (!configured) return;
    const clientId = getGoogleClientId();
    if (!clientId) return;
    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        if (cancelled) return;
        const w = window as unknown as { google?: GoogleSdk };
        if (!w.google) return;
        w.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => {
            const info = decodeGoogleJwt(response.credential);
            if (info) onSuccess(info);
          },
        });
      })
      .catch(() => {
        /* fall back silently */
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configured]);

  function realSignIn() {
    const w = window as unknown as { google?: GoogleSdk };
    if (!w.google) return;
    setBusy(true);
    w.google.accounts.id.prompt(() => {
      setBusy(false);
    });
  }

  function handleClick() {
    if (configured) {
      realSignIn();
    } else {
      setDemoOpen(true);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        className="flex w-full items-center justify-center gap-3 rounded-full border border-stone-200 bg-white px-4 py-3 font-medium text-stone-800 shadow-sm transition hover:bg-stone-50 disabled:opacity-50"
      >
        <GoogleG />
        <span>
          {busy
            ? "Opening Google..."
            : mode === "signup"
              ? "Continue with Google"
              : "Log in with Google"}
        </span>
      </button>

      {demoOpen && (
        <DemoAccountPicker
          mode={mode}
          onClose={() => setDemoOpen(false)}
          onPick={(u) => {
            setDemoOpen(false);
            onSuccess(u);
          }}
        />
      )}
    </>
  );
}

function DemoAccountPicker({
  mode,
  onClose,
  onPick,
}: {
  mode: "signin" | "signup";
  onClose: () => void;
  onPick: (u: GoogleUserInfo) => void;
}) {
  const [customEmail, setCustomEmail] = useState("");
  const [customName, setCustomName] = useState("");
  const [showCustom, setShowCustom] = useState(false);

  function useCustom() {
    if (!customEmail.trim()) return;
    onPick({
      email: customEmail.trim().toLowerCase(),
      name: customName.trim() || customEmail.split("@")[0],
      sub: `demo-${Date.now()}`,
      picture: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(customName || customEmail)}&backgroundColor=ff8f3e`,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm animate-slide-up overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        {/* Header — styled like Google's account chooser */}
        <div className="border-b border-stone-100 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GoogleG size={20} />
              <span className="font-medium text-stone-700">
                Sign in with Google
              </span>
            </div>
            <button
              onClick={onClose}
              className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100"
            >
              <X size={16} />
            </button>
          </div>
          <p className="mt-3 text-base font-semibold text-stone-900">
            Choose an account
          </p>
          <p className="text-xs text-stone-500">to continue to Nibble</p>
        </div>

        {/* Accounts */}
        <div className="max-h-80 overflow-y-auto">
          {DEMO_GOOGLE_ACCOUNTS.map((a) => (
            <button
              key={a.sub}
              onClick={() => onPick(a)}
              className="flex w-full items-center gap-3 px-5 py-3 text-left transition hover:bg-stone-50"
            >
              {a.picture && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={a.picture}
                  alt=""
                  className="h-9 w-9 rounded-full"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-stone-900">
                  {a.name}
                </p>
                <p className="truncate text-xs text-stone-500">{a.email}</p>
              </div>
            </button>
          ))}

          {!showCustom ? (
            <button
              onClick={() => setShowCustom(true)}
              className="flex w-full items-center gap-3 px-5 py-3 text-left transition hover:bg-stone-50"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-stone-600">
                +
              </div>
              <p className="text-sm font-medium text-stone-700">
                Use another account
              </p>
            </button>
          ) : (
            <div className="space-y-2 px-5 py-3">
              <input
                autoFocus
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Full name"
                className="w-full rounded-lg border border-stone-200 bg-cream-50 px-3 py-2 text-sm focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
              />
              <input
                type="email"
                value={customEmail}
                onChange={(e) => setCustomEmail(e.target.value)}
                placeholder="email@gmail.com"
                className="w-full rounded-lg border border-stone-200 bg-cream-50 px-3 py-2 text-sm focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
              />
              <button
                onClick={useCustom}
                disabled={!customEmail.trim()}
                className="w-full rounded-lg bg-peach-500 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                Continue as {customEmail || "..."}
              </button>
            </div>
          )}
        </div>

        {/* Demo mode notice */}
        <div className="border-t border-stone-100 bg-amber-50 px-5 py-3 text-[11px] text-amber-800">
          <strong>Demo mode:</strong> Real Google sign-in activates when{" "}
          <code className="rounded bg-amber-100 px-1 font-mono">
            NEXT_PUBLIC_GOOGLE_CLIENT_ID
          </code>{" "}
          is set in <code className="font-mono">.env.local</code>. Mode:{" "}
          {mode === "signin" ? "log in" : "sign up"}.
        </div>
      </div>
    </div>
  );
}

function GoogleG({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        fill="#FFC107"
        d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
      />
      <path
        fill="#FF3D00"
        d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0124 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 01-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
      />
    </svg>
  );
}
