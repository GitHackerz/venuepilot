import { dashboardManifest } from "@/features/dashboard/pwa/manifest";

export function GET(): Response {
  return Response.json(dashboardManifest(), {
    headers: {
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Content-Type": "application/manifest+json; charset=utf-8",
    },
  });
}
