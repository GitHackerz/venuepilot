import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { locales } from "@/i18n/config";
import { shareImageForMedia } from "@/lib/media";
import { api } from "@/services";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!siteConfig.allowIndexing) return [];
  const paths = [
    "",
    "/experiences",
    "/tarifs",
    "/reservation",
    "/team-building",
    "/faq",
    "/visiter",
  ];
  const alternatesFor = (path: string) => ({
    languages: Object.fromEntries(
      locales.map((locale) => [locale, `${siteConfig.url}/${locale}${path}`])
    ),
  });
  const staticPages = locales.flatMap((locale) =>
    paths.map((path) => ({
      url: `${siteConfig.url}/${locale}${path}`,
      alternates: alternatesFor(path),
    }))
  );
  // A catalogue outage should not take the entire sitemap offline. Static routes
  // remain valid even when room data cannot be fetched for this request.
  const rooms = await api.rooms("fr").catch(() => []);
  const roomPages = locales.flatMap((locale) =>
    rooms.map((room) => {
      const path = `/experiences/${room.slug}`;
      const image = shareImageForMedia(room.heroMedia);
      return {
        url: `${siteConfig.url}/${locale}${path}`,
        alternates: alternatesFor(path),
        ...(image
          ? { images: [image.startsWith("http") ? image : `${siteConfig.url}${image}`] }
          : {}),
      };
    })
  );
  return [...staticPages, ...roomPages];
}
