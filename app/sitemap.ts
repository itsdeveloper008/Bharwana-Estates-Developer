import type { MetadataRoute } from "next";
import { SEO_LANDINGS, landingHasEnough, matchLandingProperties } from "@/content/seo-landings";
import { propertyPath } from "@/lib/seo/slug";
import { SITE_ORIGIN } from "@/lib/seo/site";
import {
  fetchPublicProperties,
  fetchSitemapProperties,
} from "@/lib/server/properties";

// Built on every request: the cached (ISR) copy stopped refreshing after the 30 Nov deploy and
// kept serving a stale list. Two small Firestore reads per fetch; Google fetches it a few times a day.
export const dynamic = "force-dynamic";

/**
 * When each static page's content last changed. Legal pages match the "Last updated" date
 * shown on the page. Update the date here when a page's text changes.
 */
const STATIC_PAGES: { path: string; updated: string; priority: number }[] = [
  { path: "/about", updated: "2026-10-13", priority: 0.6 },
  { path: "/contact", updated: "2026-12-14", priority: 0.6 },
  { path: "/team", updated: "2026-10-27", priority: 0.6 },
  { path: "/faq", updated: "2026-09-04", priority: 0.6 },
  { path: "/map", updated: "2026-11-30", priority: 0.6 },
  { path: "/privacy", updated: "2026-08-28", priority: 0.3 },
  { path: "/terms", updated: "2026-08-28", priority: 0.3 },
  { path: "/cookies", updated: "2026-08-28", priority: 0.3 },
  { path: "/disclaimer", updated: "2026-08-28", priority: 0.3 },
  { path: "/deletion-policy", updated: "2026-09-04", priority: 0.3 },
];

const FALLBACK_DATE = "2026-11-30";

function latest(dates: (string | undefined)[]): Date {
  const times = dates.map((date) => Date.parse(date ?? "")).filter((time) => Number.isFinite(time));
  return new Date(times.length > 0 ? Math.max(...times) : Date.parse(FALLBACK_DATE));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Only PUBLISHED listings: sold, reserved and removed ones drop out on the next fetch.
  const [published, allPublic] = await Promise.all([
    fetchSitemapProperties(),
    fetchPublicProperties(500),
  ]);
  const modifiedById = new Map(published.map((row) => [row.id, row.lastModified]));

  // Home and /properties change whenever any listing does.
  const newestListing = latest(published.map((row) => row.lastModified));
  const hubs: MetadataRoute.Sitemap = [
    { url: `${SITE_ORIGIN}/`, lastModified: newestListing, changeFrequency: "daily", priority: 1 },
    {
      url: `${SITE_ORIGIN}/properties`,
      lastModified: newestListing,
      changeFrequency: "daily",
      priority: 0.9,
    },
  ];

  const staticRoutes: MetadataRoute.Sitemap = STATIC_PAGES.map((page) => ({
    url: `${SITE_ORIGIN}${page.path}`,
    lastModified: new Date(page.updated),
    changeFrequency: "monthly",
    priority: page.priority,
  }));

  // A landing page changes when one of the listings on it does.
  const landings: MetadataRoute.Sitemap = SEO_LANDINGS.flatMap((landing) => {
    const matches = matchLandingProperties(allPublic, landing.filter);
    if (!landingHasEnough(landing, matches)) return [];
    return [
      {
        url: `${SITE_ORIGIN}/${landing.slug}`,
        lastModified: latest(
          matches.map((property) => modifiedById.get(property.id) ?? property.statusUpdatedAt ?? property.createdAt),
        ),
        changeFrequency: "daily" as const,
        priority: 0.8,
      },
    ];
  });

  const properties: MetadataRoute.Sitemap = published.map((row) => ({
    url: `${SITE_ORIGIN}${propertyPath({ id: row.id, title: row.title, city: row.city })}`,
    lastModified: new Date(row.lastModified),
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [...hubs, ...staticRoutes, ...landings, ...properties];
}
