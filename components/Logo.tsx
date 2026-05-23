import Image from "next/image";

/**
 * The Nibble brand mark — a peach with a small bite missing (a literal
 * nibble!). Replaces the prior generic Heart-in-circle treatment that
 * appeared across the landing page, auth pages, AppShell, and onboarding.
 *
 * Uses next/image so the same 2000x2000 source serves crisp variants at
 * every render size. Wrapped in a div with the same size so layout math
 * stays predictable (avatars + nav bar slots assume a square box).
 *
 * Sizes used across the app today (matching the previous Heart sizes):
 *   - 20px  → footer
 *   - 28px  → landing page header (default)
 *   - 36px  → AppShell desktop header (custom larger)
 *   - 48px  → AppShell mobile header / signup-login hero
 *   - 56px  → onboarding hero
 */
export function Logo({
  size = 28,
  className = "",
  priority = false,
}: {
  size?: number;
  className?: string;
  priority?: boolean;
}) {
  return (
    <div
      className={`relative flex-shrink-0 ${className}`}
      style={{ width: size, height: size }}
      aria-label="Nibble"
    >
      <Image
        src="/nibble-logo.png"
        alt="Nibble"
        width={size}
        height={size}
        priority={priority}
        // Crisp scaling for small sizes — the source is 2000×2000.
        quality={92}
        sizes={`${size}px`}
      />
    </div>
  );
}
