import type { MetadataRoute } from "next";

export function dashboardManifest(): MetadataRoute.Manifest {
  return {
    name: "VenuePilot Staff",
    short_name: "Room Staff",
    description: "Outil quotidien des équipes VenuePilot.",
    start_url: "/dashboard",
    scope: "/dashboard",
    display: "standalone",
    background_color: "#f5f2ea",
    theme_color: "#202320",
    lang: "fr",
    orientation: "any",
    icons: [
      {
        src: "/dashboard/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/dashboard/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/dashboard/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
