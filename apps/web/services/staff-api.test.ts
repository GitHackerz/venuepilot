import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { bookingFiltersQuery, staffRequest } from "./staff-api";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("staff API query serialization", () => {
  it("omits empty filters and preserves supported values", () => {
    expect(
      bookingFiltersQuery({
        page: 2,
        pageSize: 25,
        query: "BK 104",
        status: "PENDING",
        roomId: "",
      })
    ).toBe("?page=2&pageSize=25&query=BK+104&status=PENDING");
  });
});

describe("staff API request headers", () => {
  it("lets the runtime set a multipart boundary for FormData", async () => {
    const request = vi.fn<typeof fetch>(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", request);

    const body = new FormData();
    body.set("file", new Blob(["media"], { type: "image/jpeg" }), "room.jpg");
    await staffRequest("/staff/rooms/room-1/media/upload", z.unknown(), {
      method: "POST",
      body,
    });

    const [, init] = request.mock.calls[0] ?? [];
    expect(new Headers(init?.headers).has("Content-Type")).toBe(false);
    expect(new Headers(init?.headers).get("X-Requested-With")).toBe("XMLHttpRequest");
  });

  it("rejects a successful response that violates its runtime contract", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Response.json({ status: 42 }))
    );

    await expect(
      staffRequest("/staff/example", z.object({ status: z.string() }))
    ).rejects.toThrow();
  });
});
