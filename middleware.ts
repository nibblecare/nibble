/**
 * No-op middleware (temporarily disabled).
 *
 * We previously did a 0.0.0.0 → localhost redirect here, but it
 * interacted badly with stale browser-cached redirects and produced
 * ERR_TOO_MANY_REDIRECTS. Until that's diagnosed end-to-end, middleware
 * does nothing — all auth flows live in /app/auth/callback/route.ts.
 */

import { NextResponse, type NextRequest } from "next/server";

export function middleware(_request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Don't run on anything for now. (We'll bring this back when
    // session-refresh middleware is needed.)
    "/__never__match__",
  ],
};
