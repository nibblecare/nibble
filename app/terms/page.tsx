import { LegalLayout, Section } from "@/components/LegalLayout";

export const metadata = {
  title: "Terms of Service — Nibble",
};

export default function TermsPage() {
  return (
    <LegalLayout title="Terms of Service" updated="May 2026">
      <p className="text-lg text-stone-600">
        By using Nibble, you agree to these terms. We've kept them short and
        readable.
      </p>

      <Section title="1. Service description">
        <p>
          Nibble is a nutrition tracking application for parents and caregivers
          of infants and toddlers. It helps you log foods, monitor nutrient
          intake against age-appropriate guidelines, and track growth.
        </p>
      </Section>

      <Section title="2. Not medical advice">
        <p>
          Nibble is <strong>not a medical device</strong> and does not provide
          medical, dietary, or therapeutic advice. Information shown — including
          nutrient targets, allergen warnings, and AI suggestions — is for
          general informational purposes only.
        </p>
        <p>
          Always consult a qualified pediatrician for medical concerns. See our{" "}
          <a href="/disclaimer" className="text-peach-600 underline">
            full medical disclaimer
          </a>
          .
        </p>
      </Section>

      <Section title="3. Your account">
        <p>
          You must be 18 or older to create an account. You are responsible for
          the accuracy of information you provide about yourself and your
          child, and for keeping your account credentials secure.
        </p>
      </Section>

      <Section title="4. Subscription & billing">
        <p>
          Nibble is free to use with core features. Pro features require a
          subscription at $20/month or $120/year (50% savings on annual
          billing). Subscriptions auto-renew unless cancelled at least 24 hours
          before the renewal date.
        </p>
        <p>
          In this demo, no real payments are processed — Stripe integration is
          required for production payments.
        </p>
      </Section>

      <Section title="5. Acceptable use">
        <p>You agree not to:</p>
        <ul className="ml-5 list-disc space-y-1">
          <li>Use Nibble for any unlawful purpose.</li>
          <li>Attempt to reverse-engineer or disrupt the service.</li>
          <li>Misrepresent your identity or your child's information.</li>
          <li>Upload photos that aren't of food in the Snap & Scan feature.</li>
        </ul>
      </Section>

      <Section title="6. Intellectual property">
        <p>
          Nibble's name, logo, and design are our property. The nutrient data
          we use comes from public sources (USDA, WHO) and is used under their
          respective licenses.
        </p>
      </Section>

      <Section title="7. Limitation of liability">
        <p>
          To the maximum extent permitted by law, Nibble and its operators are
          not liable for any decisions you make based on information shown in
          the app. Use Nibble as a tracking tool, not as a substitute for
          professional medical guidance.
        </p>
      </Section>

      <Section title="8. Changes">
        <p>
          We may update these terms occasionally. We'll notify you of material
          changes via email or in-app banner.
        </p>
      </Section>

      <Section title="9. Contact">
        <p>
          Questions? Email{" "}
          <a
            href="mailto:hello@nibble.app"
            className="text-peach-600 underline"
          >
            hello@nibble.app
          </a>
          .
        </p>
      </Section>
    </LegalLayout>
  );
}
