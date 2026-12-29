import type { MediaAsset, RoomSummary } from "@venuepilot/contracts";
import { describe, expect, it } from "vitest";
import { catalogueFacts } from "./catalogue";
import { imageForMedia, shareImageForMedia } from "./media";

function room(id: string, minPlayers: number, maxPlayers: number): RoomSummary {
  return {
    id,
    slug: id,
    name: id,
    category: "Test",
    synopsis: "Test",
    durationMinutes: 60,
    minPlayers,
    maxPlayers,
    intensity: "MEDIUM",
    successRate: null,
    heroMedia: {
      id: `media-${id}`,
      kind: "IMAGE",
      url: `/${id}.jpg`,
      alt: id,
      isFallback: false,
    },
    startingPrice: null,
  };
}

describe("public business presentation", () => {
  it("derives catalogue bounds and a playable shared default from API rooms", () => {
    expect(catalogueFacts([room("one", 2, 6), room("two", 4, 9)])).toMatchObject({
      roomCount: 2,
      minPlayers: 2,
      maxPlayers: 9,
      commonPartySize: 4,
      partySizes: [2, 3, 4, 5, 6, 7, 8, 9],
    });
  });

  it("falls back to the catalogue minimum when rooms have no shared party size", () => {
    expect(catalogueFacts([room("one", 2, 3), room("two", 5, 7)])?.commonPartySize).toBe(2);
    expect(catalogueFacts([])).toBeNull();
  });

  it("uses a video poster for image surfaces and never shares neutral fallback art", () => {
    const video = {
      id: "video",
      kind: "VIDEO",
      url: "/room.mp4",
      posterUrl: "/room-poster.jpg",
      alt: "Room trailer",
      isFallback: false,
    } satisfies MediaAsset;
    expect(imageForMedia(video)).toEqual({ src: "/room-poster.jpg", isFallback: false });
    expect(shareImageForMedia(video)).toBe("/room-poster.jpg");

    const missingPoster = { ...video, posterUrl: undefined };
    expect(imageForMedia(missingPoster)).toEqual({
      src: "/media/brand-keyhole.png",
      isFallback: true,
    });
    expect(shareImageForMedia(missingPoster)).toBeNull();
  });
});
