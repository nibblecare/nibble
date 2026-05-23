export const APP_NAME = "Nibble";
export const APP_TAGLINE = "AI nutrition for pregnancy and beyond";
export const APP_SUBHEADLINE =
  "Folate. Iron. DHA. Choline. The nutrients your baby's brain is built from are easy to miss. Nibble shows you exactly what you're giving them — every meal, every week, all the way to age 5.";

export const FREE_SCAN_LIMIT = 5;

export const PRICING = {
  // Legacy flat shape (Plus tier prices) — kept so existing Paywall / landing
  // pages don't break. Prefer PRICING.plus / PRICING.pro below.
  monthly: 20,
  yearly: 120,
  yearlySavingsPercent: 50,
  plus: {
    monthly: 20,
    annual: 120,
    annualSavingsPercent: 50,
  },
  pro: {
    monthly: 100,
    annual: 600,
    annualSavingsPercent: 50,
  },
};

export const FREE_FEATURES = [
  "Track 1 baby or pregnancy",
  "Snap & Scan food logging (5/day)",
  "Full nutrient dashboard — 15 nutrients vs WHO/IOM targets",
  "Pregnancy mode with trimester targets & food safety warnings",
  "Growth tracking with WHO percentile curves",
  "Unlimited history",
];

export const PLUS_FEATURES = [
  "Everything in Free",
  "Unlimited Snap & Scan food logging",
  "Up to 4 profiles (twins, siblings, pregnancy + baby)",
  "AI nutrition chat — 10 messages/day",
  "AI medical image analysis (lab reports, growth charts, rashes)",
  "Daily AI nutrition summary on your dashboard",
];

export const PRO_FEATURES = [
  "Everything in Plus",
  "Unlimited AI nutrition chat",
  "AI symptom video consultations (Gemini Pro)",
  "Personalized meal & recipe suggestions",
  "Smart reminders for meals, naps & milestones",
  "Unlimited profiles",
  "Priority support",
];


export const STRIPE_PLACEHOLDER_MESSAGE =
  "Connect your Stripe account to start accepting payments.";

/** Emails auto-promoted to Pro on signup (for testing/demos). */
export const PRO_ALLOWLIST = new Set<string>([
  "jackylaiyc@gmail.com",
]);

/** Emails that can access /admin (the analytics dashboard). */
export const ADMIN_EMAILS = new Set<string>([
  "nibble.care@gmail.com",
  "jackylaiyc@gmail.com",
]);

export const COMMON_ALLERGENS = [
  "milk",
  "egg",
  "peanut",
  "tree-nut",
  "soy",
  "wheat",
  "fish",
  "shellfish",
  "sesame",
] as const;

export const ALLERGEN_LABELS: Record<string, string> = {
  milk: "Milk",
  egg: "Egg",
  peanut: "Peanut",
  "tree-nut": "Tree Nut",
  soy: "Soy",
  wheat: "Wheat",
  fish: "Fish",
  shellfish: "Shellfish",
  sesame: "Sesame",
};

/** Pretty-print any allergen (common or user-typed custom). */
export function allergenLabel(key: string): string {
  if (ALLERGEN_LABELS[key]) return ALLERGEN_LABELS[key];
  // Title-case user-typed strings like "strawberry" → "Strawberry"
  return key
    .split(/[\s-]+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

export const DIETARY_RESTRICTIONS = [
  "vegetarian",
  "vegan",
  "kosher",
  "halal",
  "gluten-free",
  "dairy-free",
] as const;
