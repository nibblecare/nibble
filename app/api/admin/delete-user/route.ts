/**
 * POST /api/admin/delete-user
 *
 * Soft-delete (or restore) a user profile.
 *
 * Body: { userId: string; action: "delete" | "restore" }
 *
 * "delete": sets profiles.deleted_at = NOW(). The row stays in the
 *           database; babies/foods/growth all stay too. The admin page
 *           hides deleted users by default but the "Deleted" filter
 *           chip can show them.
 *
 * "restore": clears profiles.deleted_at.
 *
 * What this does NOT do (intentionally):
 *   - Delete the auth.users row (would log the user out instantly)
 *   - Delete babies / foods / growth (preserved in case of accidental delete)
 *   - Cancel Stripe subscriptions (do that separately in Stripe Dashboard)
 *
 * For full GDPR erasure, follow up with manual deletes — this endpoint
 * is the soft path used for normal admin housekeeping.
 *
 * Admin-only. Returns 403 for non-admins.
 */

import { NextResponse } from "next/server";
import {
  createServerSupabase,
  createServiceRoleSupabase,
} from "@/lib/supabase/server";
import { ADMIN_EMAILS } from "@/lib/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  // Admin check
  let callerEmail: string;
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email || !ADMIN_EMAILS.has(user.email.toLowerCase())) {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }
    callerEmail = user.email;
  } catch {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  // Parse + validate
  const body = await req.json().catch(() => ({}));
  const userId = typeof body.userId === "string" ? body.userId : "";
  const action = body.action === "restore" ? "restore" : "delete";
  if (!userId) {
    return NextResponse.json(
      { ok: false, error: "invalid_input", detail: "userId required" },
      { status: 400 },
    );
  }

  // Prevent an admin from deleting themselves (foot-gun protection)
  const admin = createServiceRoleSupabase();
  if (action === "delete") {
    const { data: target } = await admin
      .from("profiles")
      .select("email")
      .eq("id", userId)
      .single();
    if (target?.email?.toLowerCase() === callerEmail.toLowerCase()) {
      return NextResponse.json(
        { ok: false, error: "cannot_delete_self" },
        { status: 400 },
      );
    }
  }

  // Apply
  const { error } = await admin
    .from("profiles")
    .update({
      deleted_at: action === "delete" ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);

  if (error) {
    console.error(`[admin ${action}] update failed`, error);
    return NextResponse.json(
      { ok: false, error: "update_failed", detail: error.message },
      { status: 500 },
    );
  }

  console.log(`[admin ${action}] ${callerEmail} ${action}d user ${userId}`);
  return NextResponse.json({ ok: true });
}
