/**
 * Food-name normalization helpers.
 *
 * USDA and Open Food Facts return messy names like:
 *   - "AVOCADO CHUNKS, AVOCADO"            (yelling + redundant)
 *   - "Avocados, raw, California"          (variety qualifier we want to dedupe away)
 *   - "Babyfood, GERBER, banana"           (category prefix we should keep)
 *
 * We clean these in two ways:
 *   1. cleanFoodName() — title-case + dedupe repeated comma segments.
 *      Used for DISPLAY.
 *   2. dedupKey() — strip variety/origin qualifiers so 4 California/Florida/
 *      Hass avocado entries collapse into one. Used to MERGE duplicates.
 */

// Words to strip when building dedup keys. These are mostly geographic origins
// or commercial-grade qualifiers that don't meaningfully change nutrition.
// We intentionally KEEP preparation words like "raw", "cooked", "mashed",
// "puree" so they don't collapse with each other.
const VARIETY_QUALIFIERS = new Set([
  // Origin
  "california",
  "florida",
  "domestic",
  "imported",
  // Apple/grape varieties
  "hass",
  "fuji",
  "gala",
  "granny",
  "smith",
  "red",
  "green",
  "delicious",
  "mcintosh",
  "navel",
  "valencia",
  "concord",
  // Commercial language
  "commercial",
  "varieties",
  "variety",
  "all",
  "any",
  "regular",
  "average",
  "generic",
  // Sizes / cuts that don't change per-100g nutrition
  "large",
  "medium",
  "small",
  "extra",
  "jumbo",
  // Linguistic noise
  "the",
  "a",
  "an",
  "of",
  "with",
  "without",
  "or",
  "and",
]);

const LOWER_TITLE_WORDS = new Set([
  "a",
  "an",
  "and",
  "the",
  "in",
  "of",
  "with",
  "for",
  "or",
  "on",
  "to",
]);

/** "AVOCADOS, RAW" → "Avocados, raw" (preserves first-cap on each segment). */
function titleCaseSegment(seg: string): string {
  const trimmed = seg.trim();
  if (!trimmed) return trimmed;

  // Leave already-mixed-case brand names alone (e.g. "iPhone", "DanActive")
  // Heuristic: if NOT all-caps and contains a lowercase letter, keep as-is.
  if (trimmed !== trimmed.toUpperCase() && /[a-z]/.test(trimmed)) {
    return trimmed;
  }

  return trimmed
    .toLowerCase()
    .split(/(\s+)/)
    .map((word, i) => {
      if (i > 0 && LOWER_TITLE_WORDS.has(word)) return word;
      if (!word.trim()) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join("");
}

/**
 * Clean a raw USDA/OFF food name for display.
 *  - Title-cases all-caps yelling
 *  - Removes duplicate comma segments ("X CHUNKS, X" → "X Chunks")
 *  - Drops a trailing single-word segment that already appears in an earlier
 *    segment (USDA Branded data often appends the food category as a final
 *    segment, e.g. "Avocado Chunks, Avocado" → "Avocado Chunks")
 *  - Trims and collapses whitespace
 */
export function cleanFoodName(raw: string): string {
  if (!raw) return raw;
  const segments = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  // Dedupe identical segments by lowercased form
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const seg of segments) {
    const k = seg.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    unique.push(seg);
  }

  // Drop trailing single-word segment if its word already appears in
  // any earlier segment ("Avocado Chunks, Avocado" → "Avocado Chunks").
  while (unique.length > 1) {
    const last = unique[unique.length - 1];
    if (/\s/.test(last)) break; // multi-word, keep
    const lastLower = last.toLowerCase();
    const earlierWords = new Set(
      unique
        .slice(0, -1)
        .join(" ")
        .toLowerCase()
        .split(/\s+/),
    );
    if (earlierWords.has(lastLower)) {
      unique.pop();
    } else {
      break;
    }
  }

  return unique.map(titleCaseSegment).join(", ");
}

/**
 * Build a key used to merge near-duplicate entries (different varieties /
 * origins of the same food). Strips qualifiers, lowercases, sorts words.
 */
export function dedupKey(name: string, brand?: string): string {
  const all = `${name} ${brand ?? ""}`
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !VARIETY_QUALIFIERS.has(w));
  // Sort so word order doesn't matter for the key
  return [...new Set(all)].sort().join(" ");
}

/**
 * Lightweight relevance score for a result vs. a query.
 * Higher is better. Used to rank within and across sources.
 */
export function relevanceScore(query: string, name: string): number {
  const q = query.toLowerCase().trim();
  if (!q) return 0;
  const n = name.toLowerCase();
  if (n === q) return 1000;
  if (n.startsWith(q)) return 500;
  // First comma segment match
  const base = n.split(",")[0].trim();
  if (base === q) return 400;
  if (base.startsWith(q)) return 200;
  if (n.includes(` ${q} `) || n.includes(` ${q},`) || n.includes(` ${q}`)) {
    return 100;
  }
  if (n.includes(q)) return 50;
  return 0;
}
