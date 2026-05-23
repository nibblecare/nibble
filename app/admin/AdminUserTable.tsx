"use client";

import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Search,
  Baby,
  Heart,
  Sparkles,
  ExternalLink,
  Mail,
  Download,
  Trash2,
  Undo2,
  StickyNote,
} from "lucide-react";

export interface AdminUserRow {
  id: string;
  email: string;
  displayName: string;
  planType: "free" | "plus" | "pro";
  proUntil: string | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  adminNotes: string;
  deletedAt: string | null;
  lastSignInAt: string | null;
  createdAt: string;
  updatedAt: string;
  profileCount: number;
  pregnancyCount: number;
  babyNames: string[];
  aiToday: number;
  aiLast7Days: number;
}

type SortKey =
  | "createdAt"
  | "lastSignInAt"
  | "email"
  | "planType"
  | "profileCount"
  | "aiToday"
  | "aiLast7Days";

type PlanFilter = "all" | "free" | "plus" | "pro";
type StatusFilter = "active" | "deleted";

export function AdminUserTable({ rows }: { rows: AdminUserRow[] }) {
  const [query, setQuery] = useState("");
  const [planFilter, setPlanFilter] = useState<PlanFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");
  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [expanded, setExpanded] = useState<string | null>(null);

  // Per-plan counts for the filter chips (use unfiltered rows so the
  // counts stay stable as you flip between chips).
  const planCounts = useMemo(
    () => ({
      all: rows.length,
      free: rows.filter((r) => r.planType === "free").length,
      plus: rows.filter((r) => r.planType === "plus").length,
      pro: rows.filter((r) => r.planType === "pro").length,
    }),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = rows;
    // Status filter (active vs deleted) — always applied
    out = out.filter((r) =>
      statusFilter === "deleted" ? r.deletedAt !== null : r.deletedAt === null,
    );
    if (planFilter !== "all") {
      out = out.filter((r) => r.planType === planFilter);
    }
    if (q) {
      out = out.filter(
        (r) =>
          r.email.toLowerCase().includes(q) ||
          r.displayName.toLowerCase().includes(q) ||
          r.babyNames.some((n) => n.toLowerCase().includes(q)),
      );
    }
    out = [...out].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      let cmp: number;
      if (typeof av === "number" && typeof bv === "number") {
        cmp = av - bv;
      } else {
        cmp = String(av ?? "").localeCompare(String(bv ?? ""));
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return out;
  }, [rows, query, planFilter, statusFilter, sortKey, sortDir]);

  const deletedCount = rows.filter((r) => r.deletedAt !== null).length;

  function downloadCsv() {
    const headers = [
      "joined",
      "email",
      "display_name",
      "plan",
      "pro_until",
      "stripe_customer_id",
      "stripe_subscription_id",
      "last_sign_in",
      "profiles_total",
      "pregnancies",
      "baby_names",
      "ai_today",
      "ai_7d",
      "deleted_at",
      "admin_notes",
    ];
    const escape = (v: string) => {
      const s = String(v ?? "");
      if (s.includes(",") || s.includes('"') || s.includes("\n")) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };
    const lines = [
      headers.join(","),
      ...filtered.map((r) =>
        [
          r.createdAt,
          r.email,
          r.displayName,
          r.planType,
          r.proUntil ?? "",
          r.stripeCustomerId ?? "",
          r.stripeSubscriptionId ?? "",
          r.lastSignInAt ?? "",
          String(r.profileCount),
          String(r.pregnancyCount),
          r.babyNames.join("; "),
          String(r.aiToday),
          String(r.aiLast7Days),
          r.deletedAt ?? "",
          r.adminNotes,
        ]
          .map(escape)
          .join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const date = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `nibble-users-${date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function toggleSort(k: SortKey) {
    if (sortKey === k) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(k);
      setSortDir("desc");
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
      {/* Filter chips + actions */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-stone-100 px-4 py-2.5">
        {(["all", "free", "plus", "pro"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPlanFilter(p)}
            className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider transition ${
              planFilter === p
                ? p === "pro"
                  ? "bg-lilac-400 text-white"
                  : p === "plus"
                    ? "bg-peach-500 text-white"
                    : p === "free"
                      ? "bg-stone-200 text-stone-700"
                      : "bg-stone-700 text-white"
                : "bg-stone-50 text-stone-500 hover:bg-stone-100"
            }`}
          >
            {p} <span className="ml-0.5 opacity-70">{planCounts[p]}</span>
          </button>
        ))}

        {/* Separator */}
        <span className="mx-1 hidden h-4 w-px bg-stone-200 sm:inline-block" />

        {/* Status: Active / Deleted */}
        <button
          type="button"
          onClick={() =>
            setStatusFilter(statusFilter === "active" ? "deleted" : "active")
          }
          className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider transition ${
            statusFilter === "deleted"
              ? "bg-red-100 text-red-700"
              : "bg-stone-50 text-stone-500 hover:bg-stone-100"
          }`}
          title={statusFilter === "active" ? "Show deleted users" : "Show active users"}
        >
          {statusFilter === "deleted" ? "Deleted" : "Active"}
          {deletedCount > 0 && statusFilter === "active" && (
            <span className="ml-0.5 text-red-500">·{deletedCount}</span>
          )}
        </button>

        <div className="flex-1" />

        {/* CSV export */}
        <button
          type="button"
          onClick={downloadCsv}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-700 transition hover:bg-stone-200 disabled:opacity-40"
        >
          <Download size={11} />
          CSV
        </button>
      </div>

      {/* Search bar */}
      <div className="flex items-center gap-2 border-b border-stone-100 px-4 py-3">
        <Search size={16} className="text-stone-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by email, name, or baby name…"
          className="flex-1 bg-transparent text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none"
        />
        <span className="text-xs text-stone-500">
          {filtered.length} of {rows.length}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wide text-stone-500">
            <tr>
              <Th sorted={sortKey === "createdAt"} dir={sortDir} onClick={() => toggleSort("createdAt")}>
                Joined
              </Th>
              <Th sorted={sortKey === "email"} dir={sortDir} onClick={() => toggleSort("email")}>
                User
              </Th>
              <Th sorted={sortKey === "planType"} dir={sortDir} onClick={() => toggleSort("planType")}>
                Plan
              </Th>
              <Th sorted={sortKey === "lastSignInAt"} dir={sortDir} onClick={() => toggleSort("lastSignInAt")}>
                Last seen
              </Th>
              <Th sorted={sortKey === "profileCount"} dir={sortDir} onClick={() => toggleSort("profileCount")}>
                Profiles
              </Th>
              <Th sorted={sortKey === "aiToday"} dir={sortDir} onClick={() => toggleSort("aiToday")}>
                AI today
              </Th>
              <Th sorted={sortKey === "aiLast7Days"} dir={sortDir} onClick={() => toggleSort("aiLast7Days")}>
                AI (7d)
              </Th>
              <Th>Billing</Th>
              <Th>Email</Th>
              <th className="px-3 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-10 text-center text-sm text-stone-500">
                  No users match this search.
                </td>
              </tr>
            ) : (
              filtered.map((r) => (
                <UserRow
                  key={r.id}
                  row={r}
                  expanded={expanded === r.id}
                  onToggle={() => setExpanded(expanded === r.id ? null : r.id)}
                />
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Th({
  children,
  sorted,
  dir,
  onClick,
}: {
  children: React.ReactNode;
  sorted?: boolean;
  dir?: "asc" | "desc";
  onClick?: () => void;
}) {
  return (
    <th className="px-3 py-2.5">
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className="inline-flex items-center gap-1 text-left hover:text-stone-900"
        >
          {children}
          {sorted &&
            (dir === "asc" ? (
              <ChevronUp size={12} />
            ) : (
              <ChevronDown size={12} />
            ))}
        </button>
      ) : (
        <span>{children}</span>
      )}
    </th>
  );
}

function UserRow({
  row,
  expanded,
  onToggle,
}: {
  row: AdminUserRow;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <tr
        onClick={onToggle}
        className={`cursor-pointer border-t border-stone-100 transition hover:bg-stone-50 ${
          expanded ? "bg-stone-50" : ""
        } ${row.deletedAt ? "opacity-50" : ""}`}
      >
        <td className="whitespace-nowrap px-3 py-2.5 text-stone-700">
          {formatDate(row.createdAt)}
        </td>
        <td className="px-3 py-2.5">
          <div>
            <p className="font-medium text-stone-900">{row.email}</p>
            {row.displayName && row.displayName !== row.email && (
              <p className="text-xs text-stone-500">{row.displayName}</p>
            )}
          </div>
        </td>
        <td className="px-3 py-2.5">
          <PlanBadge plan={row.planType} />
        </td>
        <td className="whitespace-nowrap px-3 py-2.5 text-stone-700">
          {row.lastSignInAt ? (
            formatRelative(row.lastSignInAt)
          ) : (
            <span className="text-stone-400">never</span>
          )}
        </td>
        <td className="px-3 py-2.5 text-stone-700">
          <span className="inline-flex items-center gap-1">
            {row.profileCount > 0 ? (
              <>
                <Baby size={12} className="text-peach-500" />
                {row.profileCount - row.pregnancyCount}
                {row.pregnancyCount > 0 && (
                  <>
                    <Heart size={12} className="ml-1 text-lilac-400" />
                    {row.pregnancyCount}
                  </>
                )}
              </>
            ) : (
              <span className="text-stone-400">—</span>
            )}
          </span>
        </td>
        <td className="px-3 py-2.5 text-stone-700">
          {row.aiToday > 0 ? row.aiToday : <span className="text-stone-400">—</span>}
        </td>
        <td className="px-3 py-2.5 text-stone-700">
          {row.aiLast7Days > 0 ? row.aiLast7Days : <span className="text-stone-400">—</span>}
        </td>
        <td className="px-3 py-2.5">
          {row.stripeCustomerId ? (
            <a
              href={`https://dashboard.stripe.com/customers/${row.stripeCustomerId}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-xs font-medium text-peach-600 hover:underline"
            >
              Stripe <ExternalLink size={10} />
            </a>
          ) : (
            <span className="text-xs text-stone-400">—</span>
          )}
        </td>
        <td className="px-3 py-2.5">
          <a
            href={`mailto:${row.email}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-xs font-medium text-stone-600 hover:text-stone-900 hover:underline"
            aria-label={`Email ${row.email}`}
          >
            <Mail size={12} /> Email
          </a>
        </td>
        <td className="px-3 py-2.5 text-stone-400">
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </td>
      </tr>
      {expanded && (
        <tr className="border-t border-stone-100 bg-stone-50">
          <td colSpan={10} className="px-6 py-4">
            <UserDetail row={row} />
          </td>
        </tr>
      )}
    </>
  );
}

function UserDetail({ row }: { row: AdminUserRow }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <DetailBlock label="Identifiers">
        <p>
          <span className="text-stone-500">User ID:</span>{" "}
          <code className="rounded bg-white px-1.5 py-0.5 text-[11px]">{row.id}</code>
        </p>
        <p>
          <span className="text-stone-500">Email:</span> {row.email}
        </p>
        {row.displayName && (
          <p>
            <span className="text-stone-500">Display name:</span>{" "}
            {row.displayName}
          </p>
        )}
      </DetailBlock>

      <DetailBlock label="Plan & billing">
        <p>
          <span className="text-stone-500">Plan:</span>{" "}
          <PlanBadge plan={row.planType} />
        </p>
        {row.proUntil && (
          <p>
            <span className="text-stone-500">Active until:</span>{" "}
            {formatDate(row.proUntil)}
          </p>
        )}
        {row.stripeCustomerId ? (
          <p>
            <span className="text-stone-500">Customer:</span>{" "}
            <a
              href={`https://dashboard.stripe.com/customers/${row.stripeCustomerId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-peach-600 hover:underline"
            >
              {row.stripeCustomerId.slice(0, 18)}…
            </a>
          </p>
        ) : (
          <p className="text-stone-400">No Stripe customer</p>
        )}
        {row.stripeSubscriptionId && (
          <p>
            <span className="text-stone-500">Subscription:</span>{" "}
            <code className="rounded bg-white px-1.5 py-0.5 text-[11px]">
              {row.stripeSubscriptionId.slice(0, 18)}…
            </code>
          </p>
        )}
      </DetailBlock>

      <DetailBlock label="Activity">
        <p>
          <span className="text-stone-500">Joined:</span>{" "}
          {formatDateTime(row.createdAt)}
        </p>
        <p>
          <span className="text-stone-500">Last sign-in:</span>{" "}
          {row.lastSignInAt ? formatDateTime(row.lastSignInAt) : "never"}
        </p>
        <p>
          <span className="text-stone-500">Last profile update:</span>{" "}
          {formatDateTime(row.updatedAt)}
        </p>
        <p>
          <span className="text-stone-500">AI messages today:</span>{" "}
          {row.aiToday}
          {row.planType === "plus" && (
            <span className="text-stone-400"> / 10</span>
          )}
        </p>
        <p>
          <span className="text-stone-500">AI messages last 7d:</span>{" "}
          {row.aiLast7Days}
        </p>
      </DetailBlock>

      {row.babyNames.length > 0 && (
        <DetailBlock label={`Profiles tracked (${row.profileCount})`}>
          <ul className="space-y-1">
            {row.babyNames.map((n, i) => (
              <li key={i}>{n || <em className="text-stone-400">unnamed</em>}</li>
            ))}
          </ul>
          {row.pregnancyCount > 0 && (
            <p className="mt-1 text-xs text-lilac-500">
              <Heart size={10} className="mr-0.5 inline" />
              {row.pregnancyCount} pregnancy
              {row.pregnancyCount === 1 ? "" : "ies"} tracked
            </p>
          )}
        </DetailBlock>
      )}

      <DetailBlock label="Admin notes">
        <NotesEditor row={row} />
      </DetailBlock>

      <DetailBlock label="Admin actions">
        <PlanChanger row={row} />
        <div className="mt-3 border-t border-stone-100 pt-3">
          <DeleteToggle row={row} />
        </div>
      </DetailBlock>
    </div>
  );
}

function NotesEditor({ row }: { row: AdminUserRow }) {
  const [notes, setNotes] = useState(row.adminNotes);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = notes !== row.adminNotes;

  async function save() {
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/set-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: row.id, notes }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.detail || data.error || `HTTP ${res.status}`);
        setSaving(false);
        return;
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="e.g. emailed about feature request; interested in family plan; reported pregnancy bug"
        rows={3}
        maxLength={5000}
        className="w-full resize-y rounded-lg border border-stone-200 bg-white p-2 text-xs text-stone-700 placeholder:text-stone-400 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
      />
      <div className="mt-1.5 flex items-center justify-between">
        <span className="text-[10px] text-stone-400">
          {notes.length} / 5000
        </span>
        <button
          type="button"
          onClick={save}
          disabled={!dirty || saving}
          className="rounded-full bg-stone-900 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white transition hover:bg-stone-700 disabled:opacity-40"
        >
          {saving ? "Saving…" : saved ? "Saved ✓" : "Save notes"}
        </button>
      </div>
      {error && <p className="mt-1 text-[11px] text-red-600">{error}</p>}
    </div>
  );
}

function DeleteToggle({ row }: { row: AdminUserRow }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deleted = row.deletedAt !== null;

  async function run() {
    const action = deleted ? "restore" : "delete";
    if (
      !confirm(
        deleted
          ? `Restore ${row.email}? They'll appear back in the active users list.`
          : `Soft-delete ${row.email}?\n\n` +
              `• Their auth session stays valid (they can still sign in until you remove them from Supabase Auth)\n` +
              `• Their babies / foods / growth entries are preserved\n` +
              `• Their Stripe subscription is NOT cancelled — do that separately\n` +
              `• You can restore from the "Deleted" filter anytime`,
      )
    ) {
      return;
    }
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/admin/delete-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: row.id, action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.detail || data.error || `HTTP ${res.status}`);
        setPending(false);
        return;
      }
      setTimeout(() => window.location.reload(), 400);
    } catch (e) {
      setError((e as Error).message);
      setPending(false);
    }
  }

  return (
    <div>
      {deleted ? (
        <button
          type="button"
          onClick={run}
          disabled={pending}
          className="inline-flex items-center gap-1 rounded-full bg-mint-100 px-3 py-1.5 text-xs font-semibold text-mint-700 transition hover:bg-mint-200 disabled:opacity-50"
        >
          <Undo2 size={12} />
          {pending ? "Restoring…" : "Restore account"}
        </button>
      ) : (
        <button
          type="button"
          onClick={run}
          disabled={pending}
          className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-100 disabled:opacity-50"
        >
          <Trash2 size={12} />
          {pending ? "Deleting…" : "Soft-delete account"}
        </button>
      )}
      {error && <p className="mt-1 text-[11px] text-red-600">{error}</p>}
      {deleted && row.deletedAt && (
        <p className="mt-1 text-[10px] text-stone-500">
          Deleted on {new Date(row.deletedAt).toLocaleString()}
        </p>
      )}
    </div>
  );
}

/**
 * Inline plan-change controls. Lets the admin set both the plan AND its
 * expiry date ("Active until"):
 *
 *   - Free plan: pro_until is cleared automatically; date input is ignored.
 *   - Plus/Pro plans: the chosen "Active until" date is sent to the server.
 *     Empty input → lifetime (2099).
 *
 * Doesn't touch Stripe — if the user has a real subscription, the next
 * webhook event will overwrite this. Use for comps and testers.
 */
function PlanChanger({ row }: { row: AdminUserRow }) {
  const [pending, setPending] = useState<"free" | "plus" | "pro" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // Date the admin picks. Empty string means "lifetime" (server fills in
  // 2099). Default to whatever's on the row; if that's already lifetime
  // (2099-ish), leave the input blank to signal "no specific end".
  const initialDate = (() => {
    if (!row.proUntil) return "";
    const d = new Date(row.proUntil);
    if (d.getFullYear() >= 2090) return ""; // lifetime sentinel
    return d.toISOString().slice(0, 10);
  })();
  const [activeUntil, setActiveUntil] = useState(initialDate);

  function shortcut(months: number | "lifetime") {
    if (months === "lifetime") {
      setActiveUntil("");
      return;
    }
    const d = new Date();
    d.setMonth(d.getMonth() + months);
    setActiveUntil(d.toISOString().slice(0, 10));
  }

  async function setPlan(planType: "free" | "plus" | "pro") {
    if (planType === row.planType && (planType === "free" || initialDate === activeUntil)) {
      return; // no-op
    }
    const dateLabel = activeUntil || "lifetime";
    if (
      !confirm(
        `Change ${row.email} from ${row.planType.toUpperCase()} → ${planType.toUpperCase()}?\n\n` +
          (planType !== "free"
            ? `Active until: ${dateLabel}\nWon't sync to Stripe.`
            : "This downgrades them. Stripe subscription (if any) is not cancelled."),
      )
    ) {
      return;
    }
    setError(null);
    setPending(planType);
    try {
      const res = await fetch("/api/admin/set-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: row.id,
          planType,
          // Only send proUntil for Plus/Pro. Empty string → server defaults
          // to lifetime; explicit date → server uses that.
          ...(planType !== "free" ? { proUntil: activeUntil } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.detail || data.error || `HTTP ${res.status}`);
        setPending(null);
        return;
      }
      setDone(true);
      setTimeout(() => window.location.reload(), 600);
    } catch (e) {
      setError((e as Error).message);
      setPending(null);
    }
  }

  return (
    <div>
      <p className="mb-2 text-stone-700">Set plan to:</p>
      <div className="flex gap-1.5">
        {(["free", "plus", "pro"] as const).map((p) => {
          const active = row.planType === p && (p === "free" || initialDate === activeUntil);
          const loading = pending === p;
          const buttonStyle = active
            ? "bg-stone-200 text-stone-700 cursor-default"
            : p === "pro"
              ? "bg-lilac-400 text-white hover:bg-lilac-500"
              : p === "plus"
                ? "bg-peach-500 text-white hover:bg-peach-600"
                : "bg-stone-100 text-stone-700 hover:bg-stone-200";
          return (
            <button
              key={p}
              type="button"
              onClick={() => setPlan(p)}
              disabled={active || pending !== null || done}
              className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-bold uppercase tracking-wider transition disabled:opacity-50 ${buttonStyle}`}
            >
              {loading ? "..." : p}
              {active && " ✓"}
            </button>
          );
        })}
      </div>

      {/* Active-until picker (only meaningful for Plus/Pro) */}
      <div className="mt-3">
        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-stone-500">
          Active until
        </label>
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={activeUntil}
            onChange={(e) => setActiveUntil(e.target.value)}
            min={new Date().toISOString().slice(0, 10)}
            placeholder="Lifetime"
            className="flex-1 rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs text-stone-900 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
          />
          {activeUntil && (
            <button
              type="button"
              onClick={() => setActiveUntil("")}
              className="rounded-full px-2 py-0.5 text-[10px] font-medium text-stone-500 hover:text-stone-700"
              title="Clear → lifetime"
            >
              clear
            </button>
          )}
        </div>
        <div className="mt-1 flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => shortcut(1)}
            className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-700 hover:bg-stone-200"
          >
            +1 mo
          </button>
          <button
            type="button"
            onClick={() => shortcut(3)}
            className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-700 hover:bg-stone-200"
          >
            +3 mo
          </button>
          <button
            type="button"
            onClick={() => shortcut(12)}
            className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-700 hover:bg-stone-200"
          >
            +1 yr
          </button>
          <button
            type="button"
            onClick={() => shortcut("lifetime")}
            className="rounded-full bg-mint-100 px-2 py-0.5 text-[10px] font-medium text-mint-700 hover:bg-mint-200"
          >
            Lifetime
          </button>
        </div>
        <p className="mt-1 text-[10px] text-stone-400">
          Empty = lifetime. Ignored when setting to Free.
        </p>
      </div>

      {done && <p className="mt-2 text-[11px] text-mint-600">✓ Updated. Refreshing…</p>}
      {error && <p className="mt-2 text-[11px] text-red-600">{error}</p>}
    </div>
  );
}

function DetailBlock({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl bg-white p-3 ring-1 ring-stone-100">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
        {label}
      </p>
      <div className="space-y-0.5 text-xs text-stone-700">{children}</div>
    </div>
  );
}

function PlanBadge({ plan }: { plan: "free" | "plus" | "pro" }) {
  const style = {
    free: "bg-stone-200 text-stone-700",
    plus: "bg-peach-100 text-peach-700",
    pro: "bg-lilac-100 text-lilac-600",
  }[plan];
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${style}`}>
      {plan === "pro" && <Sparkles size={9} />}
      {plan}
    </span>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** Relative time like "3m ago", "2h ago", "5d ago" — used for Last seen. */
function formatRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.floor(ms / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day}d ago`;
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
