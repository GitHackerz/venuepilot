export const siteConfig = {
  name: "VenuePilot",
  description: "A multilingual experience booking and venue operations platform.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://venuepilot.example",
  allowIndexing: process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true",
};
