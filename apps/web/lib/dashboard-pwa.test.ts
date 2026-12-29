import { describe, expect, it } from "vitest";
import { dashboardManifest } from "@/features/dashboard/pwa/manifest";

describe("dashboard PWA manifest", () => {
  it("opens the installed experience inside the protected dashboard scope", () => {
    const value = dashboardManifest();

    expect(value.start_url).toBe("/dashboard");
    expect(value.scope).toBe("/dashboard");
    expect(value.display).toBe("standalone");
    expect(value.lang).toBe("fr");
  });

  it("provides standard and maskable branded icons", () => {
    const purposes = valueIcons(dashboardManifest()).map((icon) => icon.purpose);

    expect(purposes).toContain("any");
    expect(purposes).toContain("maskable");
  });
});

function valueIcons(value: ReturnType<typeof dashboardManifest>) {
  return Array.isArray(value.icons) ? value.icons : [];
}
