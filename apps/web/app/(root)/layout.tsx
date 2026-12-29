import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import "../globals.css";
import { siteConfig } from "@/config/site";

const sans = Manrope({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const display = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  weight: ["500", "600", "700"],
});

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#0b0b0a",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: "VenuePilot | Experience booking and venue operations",
  description: siteConfig.description,
};

export default function RootRedirectLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" data-scroll-behavior="smooth">
      <body className={`${sans.variable} ${display.variable}`}>{children}</body>
    </html>
  );
}
