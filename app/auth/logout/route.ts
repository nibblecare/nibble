/**
 * Server-side logout — clears the Supabase auth cookie and redirects home.
 * Triggered by POST from a sign-out button (or GET as a fallback).
 */

import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

async function handle(request: Request) {
  try {
    const supabase = await createServerSupabase();
    await supabase.auth.signOut();
  } catch {
    // ignore — already signed out / no session
  }
  return NextResponse.redirect(new URL("/", request.url));
}

export const POST = handle;
export const GET = handle;
