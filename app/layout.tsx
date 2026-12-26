import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { LocaleProvider } from "@/lib/i18n/context";

// Font files live in the repo so builds never depend on a remote font service.
// Sources, versions and licenses: app/fonts/README.md
const khmer = localFont({
  src: "./fonts/NotoSansKhmer.woff2",
  variable: "--font-khmer",
  weight: "400 700",
  display: "swap",
});

const outfit = localFont({
  src: "./fonts/Outfit.woff2",
  variable: "--font-outfit",
  weight: "300 900",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "./fonts/JetBrainsMono.woff2",
  variable: "--font-mono",
  weight: "400 700",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ONGDU — ល្បែងបៀ 3 ជួរ",
  description: "លេង ONGDU៖ រៀបបៀ 9 សន្លឹកជា 3 ជួរ ទល់នឹង AI។ គាំទ្រភាសាខ្មែរ និង English។",
  keywords: ["card game", "poker", "chinese poker", "strategy game", "multiplayer"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="km">
      <body
        className={`${outfit.variable} ${jetbrainsMono.variable} ${khmer.variable} antialiased font-sans`}
      >
        <LocaleProvider>{children}</LocaleProvider>
      </body>
    </html>
  );
}
