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
} from "lucide-react";

export interface AdminUserRow {
  id: string;
  email: string;
  displayName: string;
  planType: "free" | "plus" | "pro";
  proUntil: string | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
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

export function AdminUserTable({ rows }: { rows: AdminUserRow[] }) {
  const [query, setQuery] = useState("");
  const [planFilter, setPlanFilter] = useState<PlanFilter>("all");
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
  }, [rows, query, planFilter, sortKey, sortDir]);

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
      {/* Filter chips */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-stone-100 px-4 py-2.5">
        {(["all", "free", "plus", "pro"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPlanFilter(p)}
            className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider transition ${
              planFilter === p
                ? p === "pro"
                  ? "bg-stone-900 text-white"
                  : p === "plus"
                    ? "bg-peach-500 text-white"
                    : p === "free"
                      ? "bg-stone-200 text-stone-700"
                      : "bg-stone-700 text-white"
                : "bg-stone-50 text-stone-500 hover:bg-stone-100"
            }`}
          >
            {p}{" "}
            <span className="ml-0.5 opacity-70">{planCounts[p]}</span>
          </button>
        ))}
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
        }`}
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

      <DetailBlock label="Admin actions">
        <PlanChanger row={row} />
      </DetailBlock>
    </div>
  );
}

/**
 * Inline plan-change controls. Sets profiles.plan_type to free/plus/pro
 * via /api/admin/set-plan. Pro/Plus comps are written with pro_until set
 * to 2099 (lifetime). Doesn't touch Stripe — if the user has a real
 * subscription, that takes precedence and the next webhook will overwrite.
 */
function PlanChanger({ row }: { row: AdminUserRow }) {
  const [pending, setPending] = useState<"free" | "plus" | "pro" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function setPlan(planType: "free" | "plus" | "pro") {
    if (planType === row.planType) return; // no-op
    if (
      !confirm(
        `Change ${row.email} from ${row.planType.toUpperCase()} → ${planType.toUpperCase()}?\n\n` +
          (planType !== "free"
            ? "This comps them lifetime access. Won't sync to Stripe."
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
        body: JSON.stringify({ userId: row.id, planType }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.detail || data.error || `HTTP ${res.status}`);
        setPending(null);
        return;
      }
      setDone(true);
      // Reload so the table shows the new plan
      setTimeout(() => window.location.reload(), 600);
    } catch (e) {
      setError((e as Error).message);
      setPending(null);
    }
  }

  return (
    <div>
      <p className="mb-2 text-stone-700">
        Set plan to:
      </p>
      <div className="flex gap-1.5">
        {(["free", "plus", "pro"] as const).map((p) => {
          const active = row.planType === p;
          const loading = pending === p;
          const buttonStyle = active
            ? "bg-stone-200 text-stone-700 cursor-default"
            : p === "pro"
              ? "bg-stone-900 text-white hover:bg-stone-800"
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
      {done && (
        <p className="mt-2 text-[11px] text-mint-600">
          ✓ Updated. Refreshing…
        </p>
      )}
      {error && (
        <p className="mt-2 text-[11px] text-red-600">{error}</p>
      )}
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
    pro: "bg-stone-900 text-white",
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
