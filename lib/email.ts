/**
 * Loops-backed email + audience layer.
 *
 * SERVER ONLY — reads LOOPS_API_KEY.
 *
 * ⏸️  CURRENT STATE: WIRED BUT DORMANT
 * ------------------------------------------------------------
 * The code below is fully functional. Events fire to Loops on signup, tier
 * change, etc. and contacts are kept in sync.
 *
 * However: NO EMAILS ARE BEING SENT YET because the drip campaigns in the
 * Loops dashboard have NOT been configured. This is deliberate — email
 * marketing is deferred until launch.
 *
 * To turn email ON:
 *   1. Go to https://app.loops.so
 *   2. Build the 4 loops described in the project's email plan
 *      (welcome drip, Plus welcome, Pro welcome, win-back)
 *   3. Publish them
 *   4. Events that are already firing from this code will start triggering
 *      the configured campaigns automatically. No code changes needed.
 *
 * If LOOPS_API_KEY is unset, all helpers below short-circuit safely with
 * { ok: false, error: "email_not_configured" } — nothing crashes.
 * ------------------------------------------------------------
 *
 * Loops handles three things for Nibble:
 *   1. Audience sync       (upsertContact)       — keep tier/baby info on each contact
 *   2. Event-driven email  (trackEvent)          — fires drip campaigns set up in Loops UI
 *   3. Transactional email (sendTransactional)   — sends a specific template by ID
 *
 * Templates and campaigns are configured in the Loops dashboard, not in code.
 * The code just fires the right events at the right moments:
 *   - signup completed       → trackEvent("user_signed_up")
 *   - upgraded to Plus       → trackEvent("upgraded_to_plus")
 *   - upgraded to Pro        → trackEvent("upgraded_to_pro")
 *   - subscription cancelled → trackEvent("downgraded_to_free")
 *   - baby reaches 6 months  → trackEvent("baby_solids_age")
 *
 * Supabase Auth still handles magic-link delivery itself (built-in SMTP) so
 * this file is NOT involved in authentication.
 */

const LOOPS_API_KEY = process.env.LOOPS_API_KEY;
const LOOPS_BASE = "https://app.loops.so/api/v1";

export const isEmailConfigured = Boolean(LOOPS_API_KEY);

type LoopsResult = { ok: true } | { ok: false; error: string };

async function loopsFetch(
  path: string,
  method: "POST" | "PUT" | "GET",
  body?: unknown,
): Promise<LoopsResult> {
  if (!LOOPS_API_KEY) return { ok: false, error: "email_not_configured" };
  try {
    const res = await fetch(`${LOOPS_BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${LOOPS_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return { ok: false, error: `loops_${res.status}: ${text.slice(0, 200)}` };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

// ============================================================
// Audience sync — keep Loops contact in sync with Supabase profile
// ============================================================

export interface ContactProperties {
  /** "free" | "plus" | "pro" */
  tier?: string;
  firstName?: string;
  lastName?: string;
  babyName?: string;
  babyBirthdate?: string;
  babyAllergies?: string[];
  /** ISO date when they signed up. */
  signedUpAt?: string;
  /** Any extra custom property the Loops audience expects. */
  [key: string]: unknown;
}

/**
 * Create or update a contact in the Loops audience.
 * Call this on signup, profile updates, and tier changes (webhook).
 */
export async function upsertContact(
  email: string,
  properties: ContactProperties = {},
): Promise<LoopsResult> {
  return loopsFetch("/contacts/update", "PUT", {
    email,
    ...properties,
    // Subscribed = true so they receive marketing emails. Loops respects
    // unsubscribe-link clicks automatically.
    subscribed: true,
  });
}

export async function deleteContact(email: string): Promise<LoopsResult> {
  return loopsFetch("/contacts/delete", "POST", { email });
}

// ============================================================
// Event tracking — fires Loops drip campaigns
// ============================================================

export type NibbleEvent =
  | "user_signed_up"
  | "upgraded_to_plus"
  | "upgraded_to_pro"
  | "downgraded_to_free"
  | "first_meal_logged"
  | "first_ai_chat"
  | "baby_solids_age"        // baby crossed 6 months
  | "weekly_summary_ready";

/**
 * Fire an event for a contact. Drip campaigns in the Loops UI listen for
 * these events and trigger the right emails (welcome, upsell, milestone tips).
 */
export async function trackEvent(
  email: string,
  eventName: NibbleEvent,
  eventProperties?: Record<string, unknown>,
): Promise<LoopsResult> {
  return loopsFetch("/events/send", "POST", {
    email,
    eventName,
    eventProperties,
  });
}

// ============================================================
// Transactional — for one-off receipts / reports
// ============================================================

/**
 * Send a transactional email by its Loops template ID.
 * Create templates in Loops dashboard → Transactional → New template.
 * Use {{variable}} placeholders that match `dataVariables` keys.
 */
export async function sendTransactional(
  email: string,
  transactionalId: string,
  dataVariables: Record<string, string | number> = {},
): Promise<LoopsResult> {
  return loopsFetch("/transactional", "POST", {
    email,
    transactionalId,
    dataVariables,
  });
}

// ============================================================
// Convenience wrappers — pre-configured for common moments
// ============================================================

/**
 * Best-effort first-name extraction.
 * - "Jacky Lai"               → "Jacky"
 * - "jacky.lai@gmail.com"     → null  (email, not a name)
 * - "Maria Sofia Hernandez"   → "Maria"
 * - undefined / empty         → null
 *
 * Templates should treat the result as optional: use `{{firstName | default:"there"}}`
 * in Loops so undefined names degrade to "Hi there".
 */
export function extractFirstName(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Looks like an email — don't use it as a name.
  if (/@/.test(trimmed)) return null;
  // Take the first whitespace-separated token, cap at 40 chars defensively.
  const first = trimmed.split(/\s+/)[0];
  if (!first || first.length > 40) return null;
  return first;
}

/** Signup: register the contact + fire welcome event */
export async function onUserSignedUp(
  email: string,
  properties: ContactProperties & { displayName?: string | null } = {},
) {
  const { displayName, ...rest } = properties;
  // Prefer an explicit firstName; otherwise derive from displayName.
  const firstName =
    rest.firstName ?? extractFirstName(displayName) ?? undefined;

  await upsertContact(email, {
    ...rest,
    firstName,
    signedUpAt: rest.signedUpAt ?? new Date().toISOString(),
    tier: rest.tier ?? "free",
  });
  await trackEvent(email, "user_signed_up");
}

/** Plan change (called from Stripe webhook) */
export async function onTierChanged(
  email: string,
  newTier: "free" | "plus" | "pro",
) {
  await upsertContact(email, { tier: newTier });
  if (newTier === "plus") await trackEvent(email, "upgraded_to_plus");
  else if (newTier === "pro") await trackEvent(email, "upgraded_to_pro");
  else await trackEvent(email, "downgraded_to_free");
}
