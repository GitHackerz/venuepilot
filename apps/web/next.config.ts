import type { NextConfig } from "next";

const apiBaseUrl = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4000/v1";
const apiOrigin = apiBaseUrl.replace(/\/v1\/?$/, "");

const nextConfig: NextConfig = {
  images: { formats: ["image/avif", "image/webp"] },
  poweredByHeader: false,
  async redirects() {
    return [
      { source: "/experiences", destination: "/fr/experiences", permanent: true },
      {
        source: "/experiences/:slug",
        destination: "/fr/experiences/:slug",
        permanent: true,
      },
      { source: "/reservation", destination: "/fr/reservation", permanent: true },
      {
        source: "/reservation/confirmation",
        destination: "/fr/reservation/confirmation",
        permanent: true,
      },
      { source: "/tarifs", destination: "/fr/tarifs", permanent: true },
      { source: "/team-building", destination: "/fr/team-building", permanent: true },
      { source: "/faq", destination: "/fr/faq", permanent: true },
      { source: "/visiter", destination: "/fr/visiter", permanent: true },
    ];
  },
  async rewrites() {
    return [{ source: "/v1/:path*", destination: `${apiOrigin}/v1/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/dashboard/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store, max-age=0" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      {
        source: "/dashboard/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
          { key: "Service-Worker-Allowed", value: "/dashboard" },
        ],
      },
      {
        source: "/dashboard/manifest.webmanifest",
        headers: [{ key: "Cache-Control", value: "no-cache" }],
      },
    ];
  },
};

export default nextConfig;
