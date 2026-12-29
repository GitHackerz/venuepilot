import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/config/site", () => ({
  siteConfig: {
    allowIndexing: true,
    name: "VenuePilot",
    description: "Test",
    url: "https://example.test",
  },
}));

vi.mock("@/services", () => ({
  api: { rooms: vi.fn() },
}));

import { api } from "@/services";
import sitemap from "./sitemap";

const rooms = vi.mocked(api.rooms);

describe("sitemap", () => {
  beforeEach(() => {
    rooms.mockReset();
  });

  it("retains every localized static route when the platform catalogue is unavailable", async () => {
    rooms.mockRejectedValueOnce(new Error("catalogue unavailable"));

    const entries = await sitemap();

    expect(rooms).toHaveBeenCalledWith("fr");
    expect(entries).toHaveLength(21);
    expect(entries.map(({ url }) => url)).toEqual(
      expect.arrayContaining([
        "https://example.test/fr",
        "https://example.test/en/reservation",
        "https://example.test/ar/visiter",
      ])
    );
  });
});
