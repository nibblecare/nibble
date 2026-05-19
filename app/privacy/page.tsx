import { LegalLayout, Section } from "@/components/LegalLayout";

export const metadata = {
  title: "Privacy Policy — Nibble",
};

export default function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy" updated="May 2026">
      <p className="text-lg text-stone-600">
        We take your family's privacy seriously. Nibble is designed to protect
        your data with strong defaults — minimal collection, no third-party
        sharing, and full control over your information.
      </p>

      <Section title="What we collect">
        <p>To provide nutrition tracking, we collect only what's necessary:</p>
        <ul className="ml-5 list-disc space-y-1">
          <li>
            <strong>Account info:</strong> your name and email address.
          </li>
          <li>
            <strong>Baby profile:</strong> name, birthdate, sex (optional), and
            allergies. Used to calculate age-appropriate nutrient targets.
          </li>
          <li>
            <strong>Tracking data:</strong> foods you log, growth measurements,
            and feeding entries.
          </li>
          <li>
            <strong>Photos:</strong> if you use Snap & Scan, the photo is sent
            to our AI provider, used only to identify the food, and is not
            stored after processing.
          </li>
        </ul>
        <p>
          We do <strong>not</strong> collect tracking cookies, fingerprints, or
          behavioral analytics across other sites.
        </p>
      </Section>

      <Section title="How we use it">
        <ul className="ml-5 list-disc space-y-1">
          <li>To calculate daily nutrient progress against age-based goals.</li>
          <li>To warn about allergens you've listed and age-inappropriate foods.</li>
          <li>To generate AI meal suggestions (Pro feature).</li>
          <li>To provide weekly reports and history (Pro feature).</li>
        </ul>
        <p>
          We do not sell, rent, or share your data with advertisers. Ever.
        </p>
      </Section>

      <Section title="Children's privacy (COPPA)">
        <p>
          Nibble is intended for parents and caregivers — not for children
          under 13. We collect information about your baby only with your
          consent, and only for the purpose of nutrition tracking. We do not
          create accounts for children.
        </p>
      </Section>

      <Section title="GDPR rights">
        <p>If you are in the EU, UK, or California, you have the right to:</p>
        <ul className="ml-5 list-disc space-y-1">
          <li>
            <strong>Access</strong> your data — use the export button in
            Settings.
          </li>
          <li>
            <strong>Delete</strong> your data — use "Sign out & delete data" in
            Settings.
          </li>
          <li>
            <strong>Portability</strong> — exports are in standard JSON.
          </li>
        </ul>
      </Section>

      <Section title="Storage & security">
        <p>
          In this demo, data is stored locally in your browser only — it never
          leaves your device. In production, data would be stored in encrypted
          form on secure cloud infrastructure.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          Questions? Email{" "}
          <a
            href="mailto:privacy@nibble.app"
            className="text-peach-600 underline"
          >
            privacy@nibble.app
          </a>
          .
        </p>
      </Section>
    </LegalLayout>
  );
}
