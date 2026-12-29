import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import "./dashboard.css";

const dashboardSans = Manrope({
  subsets: ["latin"],
  variable: "--font-dashboard",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "VenuePilot Staff", template: "%s · VenuePilot Staff" },
  description: "Outil quotidien des équipes VenuePilot.",
  manifest: "/dashboard/manifest.webmanifest",
  robots: { index: false, follow: false, noarchive: true },
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#202320",
  viewportFit: "cover",
};

export default function DashboardRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={dashboardSans.variable}>
      <body className="dashboard-body">{children}</body>
    </html>
  );
}
