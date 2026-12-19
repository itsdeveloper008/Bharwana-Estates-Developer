import { NextResponse, type NextRequest } from "next/server";
import { SEO_LANDINGS } from "@/content/seo-landings";

/** Pretty SEO landing URLs → internal `/seo-landing/[slug]` (keeps `/about` etc. untouched). */
const SEO_LANDING_SLUGS = new Set(SEO_LANDINGS.map((landing) => landing.slug));

export function proxy(request: NextRequest) {
  const slug = request.nextUrl.pathname.replace(/^\//, "");
  if (!SEO_LANDING_SLUGS.has(slug)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = `/seo-landing/${slug}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Every landing slug mentions Multan; the set above decides which of these are real pages.
  matcher: ["/:slug([a-z0-9-]*multan[a-z0-9-]*)"],
};
