import type { Metadata } from "next";
import "./globals.css";
import { PostHogProvider } from "@/components/PostHogProvider";

export const metadata: Metadata = {
  title: "Nibble — Your AI-Powered Baby Nutrition Tracker",
  description:
    "Know your baby's growth, track your baby's meals, and stay on top of your nutrients — all in one place.",
  openGraph: {
    title: "Nibble — Baby Nutrition Tracker",
    description:
      "Track your baby's nutrition with AI-powered Snap & Scan, growth tracking, and weekly reports.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-cream-50 antialiased">
        <PostHogProvider>{children}</PostHogProvider>
      </body>
    </html>
  );
}
