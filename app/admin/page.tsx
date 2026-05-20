/**
 * /admin — Internal admin dashboard.
 *
 * Gated to ADMIN_EMAILS (from lib/constants.ts). Anyone else is redirected
 * to the dashboard. We don't return a 404 because that would tip off
 * non-admins that an admin page exists.
 *
 * Server-side data fetch uses the service-role Supabase client (bypasses
 * RLS) so we can read across all users. The actual table UI is a Client
 * Component for sorting / drill-down.
 */

import { redirect } from "next/navigation";
import {
  createServerSupabase,
  createServiceRoleSupabase,
} from "@/lib/supabase/server";
import { ADMIN_EMAILS } from "@/lib/constants";
import { AdminUserTable, type AdminUserRow } from "./AdminUserTable";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  // 1. Auth gate
  const session = await createServerSupabase();
  const {
    data: { user },
  } = await session.auth.getUser();
  if (!user || !user.email || !ADMIN_EMAILS.has(user.email.toLowerCase())) {
    redirect("/dashboard");
  }

  // 2. Fetch data via service role (bypasses RLS).
  const admin = createServiceRoleSupabase();

  // All profiles
  const { data: profiles } = await admin
    .from("profiles")
    .select(
      "id, email, display_name, plan_type, pro_until, stripe_customer_id, stripe_subscription_id, created_at, updated_at",
    )
    .order("created_at", { ascending: false });

  // All babies — aggregate per user
  const { data: babies } = await admin
    .from("babies")
    .select("user_id, is_pregnancy, name, birthdate, due_date");

  // AI usage today + last 7d totals
  const todayIso = new Date().toISOString().slice(0, 10);
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const { data: usageRows } = await admin
    .from("ai_chat_usage")
    .select("user_id, date, message_count")
    .gte("date", sevenDaysAgo.toISOString().slice(0, 10));

  // Build the joined rows.
  const rows: AdminUserRow[] = (profiles ?? []).map((p) => {
    const myBabies = (babies ?? []).filter((b) => b.user_id === p.id);
    const myUsage = (usageRows ?? []).filter((u) => u.user_id === p.id);
    const todayUsage =
      myUsage.find((u) => u.date === todayIso)?.message_count ?? 0;
    const weekUsage = myUsage.reduce(
      (acc, u) => acc + (u.message_count ?? 0),
      0,
    );
    return {
      id: p.id,
      email: p.email ?? "",
      displayName: p.display_name ?? "",
      planType: (p.plan_type as "free" | "plus" | "pro") ?? "free",
      proUntil: p.pro_until ?? null,
      stripeCustomerId: p.stripe_customer_id ?? null,
      stripeSubscriptionId: p.stripe_subscription_id ?? null,
      createdAt: p.created_at,
      updatedAt: p.updated_at,
      profileCount: myBabies.length,
      pregnancyCount: myBabies.filter((b) => b.is_pregnancy).length,
      babyNames: myBabies.map((b) => b.name).filter(Boolean),
      aiToday: todayUsage,
      aiLast7Days: weekUsage,
    };
  });

  // Stats for the header
  const total = rows.length;
  const planMix = {
    free: rows.filter((r) => r.planType === "free").length,
    plus: rows.filter((r) => r.planType === "plus").length,
    pro: rows.filter((r) => r.planType === "pro").length,
  };
  const lastWeek = new Date();
  lastWeek.setDate(lastWeek.getDate() - 7);
  const newThisWeek = rows.filter(
    (r) => new Date(r.createdAt) >= lastWeek,
  ).length;
  const totalBabies = rows.reduce((a, r) => a + r.profileCount, 0);
  const totalPregnancies = rows.reduce((a, r) => a + r.pregnancyCount, 0);
  const activeAiToday = rows.filter((r) => r.aiToday > 0).length;

  return (
    <main className="min-h-screen bg-stone-50">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <header className="mb-6 flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Admin
            </p>
            <h1 className="font-display text-3xl font-semibold text-stone-900">
              Nibble Dashboard
            </h1>
            <p className="mt-1 text-sm text-stone-500">
              All Supabase-synced activity. Food logs aren&apos;t synced yet
              — those live per-device.
            </p>
          </div>
          <p className="text-xs text-stone-400">
            Signed in as {user.email}
          </p>
        </header>

        {/* Stat tiles */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <StatTile label="Total users" value={total} />
          <StatTile label="New (7d)" value={newThisWeek} accent="mint" />
          <StatTile label="Plus" value={planMix.plus} accent="peach" />
          <StatTile label="Pro" value={planMix.pro} accent="lilac" />
          <StatTile
            label="Profiles tracked"
            value={totalBabies}
            sub={`${totalPregnancies} pregnancies`}
          />
          <StatTile
            label="AI active today"
            value={activeAiToday}
            sub={`/ ${total} users`}
          />
        </section>

        {/* Main table */}
        <section className="mt-8">
          <AdminUserTable rows={rows} />
        </section>
      </div>
    </main>
  );
}

function StatTile({
  label,
  value,
  sub,
  accent = "neutral",
}: {
  label: string;
  value: number | string;
  sub?: string;
  accent?: "neutral" | "mint" | "peach" | "lilac";
}) {
  const accentClass = {
    neutral: "bg-white ring-stone-200",
    mint: "bg-mint-50 ring-mint-200",
    peach: "bg-peach-50 ring-peach-200",
    lilac: "bg-lilac-50 ring-lilac-200",
  }[accent];
  return (
    <div className={`rounded-2xl p-4 ring-1 ${accentClass}`}>
      <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
        {label}
      </p>
      <p className="mt-1 font-display text-2xl font-semibold text-stone-900">
        {value}
      </p>
      {sub && <p className="text-xs text-stone-500">{sub}</p>}
    </div>
  );
}
