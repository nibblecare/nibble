import Link from "next/link";
import { Heart } from "lucide-react";

export function LegalLayout({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-cream-50">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-peach-500 text-white">
              <Heart size={16} fill="currentColor" />
            </div>
            <span className="font-display text-lg font-semibold">Nibble</span>
          </Link>
          <Link
            href="/"
            className="text-sm text-stone-600 hover:text-stone-900"
          >
            ← Home
          </Link>
        </div>
      </header>

      <article className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="font-display text-3xl font-semibold text-stone-900 sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 text-sm text-stone-500">Last updated: {updated}</p>

        <div className="prose-nibble mt-8 space-y-6 text-stone-700">
          {children}
        </div>

        <div className="mt-12 flex flex-wrap gap-3 border-t border-stone-200 pt-8 text-sm">
          <Link href="/privacy" className="text-peach-600 hover:underline">
            Privacy Policy
          </Link>
          <span className="text-stone-300">•</span>
          <Link href="/terms" className="text-peach-600 hover:underline">
            Terms of Service
          </Link>
          <span className="text-stone-300">•</span>
          <Link href="/disclaimer" className="text-peach-600 hover:underline">
            Medical Disclaimer
          </Link>
        </div>
      </article>
    </main>
  );
}

export function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="font-display text-xl font-semibold text-stone-900">
        {title}
      </h2>
      <div className="mt-3 space-y-3 leading-relaxed text-stone-700">
        {children}
      </div>
    </section>
  );
}
