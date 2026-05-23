import type { Metadata } from "next";
import "./globals.css";
import { PostHogProvider } from "@/components/PostHogProvider";

export const metadata: Metadata = {
  title: "Nibble — AI nutrition for pregnancy and beyond",
  description:
    "Track every nutrient your baby is getting — from conception to age 5. WHO/IOM-aligned targets, AI guidance, medical image analysis. Built for pregnant women and new parents who want certainty, not guesswork.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png" },
      { url: "/nibble-logo-200.png", type: "image/png", sizes: "200x200" },
    ],
    apple: "/nibble-logo-200.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Nibble",
  },
  openGraph: {
    title: "Nibble — AI nutrition for pregnancy and beyond",
    description:
      "Folate, iron, DHA, choline — the nutrients that build your baby's brain are easy to miss. Nibble shows you exactly what you're giving them.",
    type: "website",
    images: [
      {
        url: "/nibble-logo.png",
        width: 2000,
        height: 2000,
        alt: "Nibble logo",
      },
    ],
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
