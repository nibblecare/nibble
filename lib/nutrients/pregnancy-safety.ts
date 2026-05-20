/**
 * Pregnancy food-safety rules.
 *
 * Mirrors lib/nutrients/safety.ts (choking hazards) but for the pregnant
 * mother. Each rule has a regex that matches against the food's display
 * name and a severity level. Consumers call `getPregnancyWarnings(name)`
 * and render the returned warnings as inline banners in the food-log
 * flow (search confirmation modal, snap & scan confirmation, etc.).
 *
 * Sources: ACOG, FDA, CDC, NHS, WHO pregnancy nutrition guidance.
 *
 * IMPORTANT: warnings are advisory — the user can still log the food.
 * Mirrors the existing choking-hazard UX pattern (warn, don't block).
 */

export type PregnancySeverity = "avoid" | "limit" | "caution";

export interface PregnancyFoodRule {
  pattern: RegExp;
  severity: PregnancySeverity;
  reason: string;
}

export interface PregnancyWarning {
  severity: PregnancySeverity;
  reason: string;
}

// Order matters for grouping in the UI — most-severe rules first.
export const PREGNANCY_FOOD_RULES: PregnancyFoodRule[] = [
  // ───── AVOID (do not consume) ─────
  {
    pattern: /\b(sushi|sashimi|raw fish|ceviche|tartare|carpaccio)\b/i,
    severity: "avoid",
    reason: "Raw fish carries listeria and parasite risk during pregnancy.",
  },
  {
    pattern: /\b(swordfish|king mackerel|shark|tilefish|bigeye tuna|marlin|orange roughy)\b/i,
    severity: "avoid",
    reason: "High mercury — fully avoid during pregnancy (linked to fetal brain development issues).",
  },
  {
    pattern: /\b(unpasteurized|raw milk|raw cheese)\b/i,
    severity: "avoid",
    reason: "Unpasteurized dairy can carry listeria — dangerous during pregnancy.",
  },
  {
    pattern: /\b(raw egg|runny egg|soft.?boiled egg|sunny.?side.?up|over.?easy|cookie dough|tiramisu|raw cookie|mousse|hollandaise|homemade caesar)\b/i,
    severity: "avoid",
    reason: "Raw or undercooked eggs carry salmonella risk.",
  },
  {
    pattern: /\b(raw sprout|alfalfa sprout|mung bean sprout|clover sprout|radish sprout)\b/i,
    severity: "avoid",
    reason: "Raw sprouts can harbor E. coli, salmonella, and listeria.",
  },
  {
    pattern: /\b(alcohol|wine|beer|cocktail|spirits|liquor|champagne|prosecco|whiskey|whisky|vodka|rum|tequila|gin|sake|sangria|mimosa)\b/i,
    severity: "avoid",
    reason: "No safe level of alcohol during pregnancy (fetal alcohol syndrome risk).",
  },

  // ───── CAUTION (safe only when fully cooked / pasteurized) ─────
  {
    pattern: /\b(brie|camembert|feta|blue cheese|roquefort|gorgonzola|queso fresco|queso blanco|panela)\b/i,
    severity: "caution",
    reason: "Soft cheeses are safe only if labeled pasteurized. Check the label before eating.",
  },
  {
    pattern: /\b(deli meat|cold cut|lunch ?meat|sliced ham|sliced turkey|salami|pepperoni|prosciutto|p[âa]t[ée]|liverwurst|mortadella|bologna|hot dog|frankfurter)\b/i,
    severity: "caution",
    reason: "Heat deli meats and hot dogs until steaming (165°F / 74°C) to kill listeria.",
  },
  {
    pattern: /\b(smoked salmon|lox|gravlax|cold-smoked|refrigerated smoked)\b/i,
    severity: "caution",
    reason: "Refrigerated smoked seafood can carry listeria — safe only if cooked into a dish (e.g. baked).",
  },

  // ───── LIMIT (small amounts OK) ─────
  {
    pattern: /\b(liver|p[âa]t[ée]|organ meat|kidney meat|haggis)\b/i,
    severity: "limit",
    reason: "High vitamin A — limit to one small serving per week during pregnancy.",
  },
  {
    pattern: /\b(coffee|espresso|caffeine|energy drink|red bull|monster|matcha|black tea|green tea|cola|red eye)\b/i,
    severity: "limit",
    reason: "Keep total caffeine under 200 mg/day during pregnancy (~1 cup of coffee).",
  },
  {
    pattern: /\b(albacore|white tuna|yellowfin tuna|ahi)\b/i,
    severity: "limit",
    reason: "Moderate mercury — limit albacore/yellowfin tuna to 6 oz/week.",
  },
  {
    pattern: /\b(canned tuna|skipjack|light tuna|tuna sandwich|tuna melt)\b/i,
    severity: "limit",
    reason: "Light/skipjack tuna is lower-mercury, but cap at ~12 oz/week.",
  },
];

/**
 * Get all pregnancy warnings that match a food's display name.
 *
 * Returns an empty array if no rules match (or the food is fine for
 * pregnancy). Callers should render each warning as its own banner;
 * `severity` drives the color (avoid=red, caution=amber, limit=blue).
 */
export function getPregnancyWarnings(foodName: string): PregnancyWarning[] {
  const out: PregnancyWarning[] = [];
  const seen = new Set<string>();
  for (const rule of PREGNANCY_FOOD_RULES) {
    if (rule.pattern.test(foodName)) {
      // Dedupe by reason — sometimes two rules in the same category match.
      if (seen.has(rule.reason)) continue;
      seen.add(rule.reason);
      out.push({ severity: rule.severity, reason: rule.reason });
    }
  }
  return out;
}

/** Daily caffeine soft cap during pregnancy (mg). For future cap-tracking UI. */
export const PREGNANCY_CAFFEINE_LIMIT_MG = 200;
