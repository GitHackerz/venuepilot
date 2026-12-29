import type { MediaAsset } from "@venuepilot/contracts";

const brandFallback = "/media/brand-keyhole.png";

export function imageForMedia(media: MediaAsset): {
  src: string;
  isFallback: boolean;
} {
  if (media.kind === "IMAGE") {
    return { src: media.url, isFallback: media.isFallback };
  }
  if (media.posterUrl) {
    return { src: media.posterUrl, isFallback: media.isFallback };
  }
  return { src: brandFallback, isFallback: true };
}

export function shareImageForMedia(media: MediaAsset): string | null {
  if (media.isFallback) return null;
  if (media.kind === "IMAGE") return media.url;
  return media.posterUrl ?? null;
}
