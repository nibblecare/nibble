import { AlertTriangle } from "lucide-react";
import { LegalLayout, Section } from "@/components/LegalLayout";

export const metadata = {
  title: "Medical Disclaimer — Nibble",
};

export default function DisclaimerPage() {
  return (
    <LegalLayout title="Medical Disclaimer" updated="May 2026">
      <div className="flex items-start gap-3 rounded-2xl bg-amber-50 p-5 ring-1 ring-amber-200">
        <AlertTriangle
          size={22}
          className="mt-0.5 flex-shrink-0 text-amber-600"
        />
        <p className="text-sm text-amber-900">
          <strong>Important:</strong> Nibble is a tracking tool only. It does
          not provide medical advice, diagnosis, or treatment. Always consult a
          qualified pediatrician or healthcare provider regarding your child's
          nutrition and health.
        </p>
      </div>

      <Section title="Not a substitute for professional care">
        <p>
          The information shown in Nibble — including age-based nutrient
          targets, allergen warnings, choking hazard alerts, growth percentiles,
          and AI meal suggestions — is for general informational purposes only.
          It is not a substitute for professional medical advice.
        </p>
        <p>
          Every baby is different. Nutritional needs vary based on individual
          factors such as health conditions, growth patterns, family history,
          and feeding practices that a pediatrician can assess.
        </p>
      </Section>

      <Section title="Nutrient targets are guidelines">
        <p>
          The daily nutrient goals shown in Nibble are based on guidance from
          the World Health Organization (WHO), the American Academy of
          Pediatrics (AAP), and the Institute of Medicine's Dietary Reference
          Intakes (DRIs). These are population-level guidelines, not
          personalized prescriptions.
        </p>
      </Section>

      <Section title="AI suggestions are not prescriptions">
        <p>
          AI-powered meal suggestions are generated from publicly available
          nutrition data and your child's logged history. They are food
          <em> ideas</em>, not medical recommendations. Do not introduce new
          foods — especially common allergens — without consulting your
          pediatrician.
        </p>
      </Section>

      <Section title="Allergen & choking warnings have limits">
        <p>
          Nibble flags common allergens and well-known choking hazards based on
          food names. These warnings can miss subtle ingredients, brand
          formulation changes, or unusual preparations. Always read the actual
          packaging and prepare foods safely for your child's age and abilities.
        </p>
      </Section>

      <Section title="When to call your pediatrician">
        <p>Contact your healthcare provider immediately if your child:</p>
        <ul className="ml-5 list-disc space-y-1">
          <li>Shows signs of an allergic reaction (rash, swelling, vomiting, trouble breathing)</li>
          <li>Has persistent feeding difficulties or refuses food</li>
          <li>Is not gaining weight as expected</li>
          <li>Has any symptom that concerns you</li>
        </ul>
      </Section>

      <Section title="Emergency">
        <p>
          For medical emergencies, call your local emergency number immediately
          (911 in the US, 999 in the UK, 112 in the EU). Do not rely on Nibble
          for emergency guidance.
        </p>
      </Section>
    </LegalLayout>
  );
}
