/**
 * POST /api/admin/set-notes
 *
 * Update an admin-only free-text notes field on a profile. Useful for
 * tracking who you emailed, why someone churned, support context, etc.
 *
 * Body: { userId: string; notes: string }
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
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email || !ADMIN_EMAILS.has(user.email.toLowerCase())) {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  // Parse + validate
  const body = await req.json().catch(() => ({}));
  const userId = typeof body.userId === "string" ? body.userId : "";
  const notes = typeof body.notes === "string" ? body.notes : "";
  if (!userId) {
    return NextResponse.json(
      { ok: false, error: "invalid_input", detail: "userId required" },
      { status: 400 },
    );
  }
  if (notes.length > 5000) {
    return NextResponse.json(
      { ok: false, error: "invalid_input", detail: "notes max 5000 chars" },
      { status: 400 },
    );
  }

  // Update
  const admin = createServiceRoleSupabase();
  const { error } = await admin
    .from("profiles")
    .update({
      admin_notes: notes || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);

  if (error) {
    console.error("[admin set-notes] update failed", error);
    return NextResponse.json(
      { ok: false, error: "update_failed", detail: error.message },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
