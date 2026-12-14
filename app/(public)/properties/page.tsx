import type { Metadata } from "next";
import { Suspense } from "react";
import { PropertiesExplorer } from "@/components/properties/properties-explorer";
import { GridSkeleton } from "@/components/ui/skeletons";
import { itemListJsonLd, JsonLd } from "@/lib/seo/json-ld";
import { absoluteUrl } from "@/lib/seo/site";
import { fetchPublicProperties } from "@/lib/server/properties";
import { toSeoSafeProperty } from "@/lib/server/seo-safe-property";

// Must be a literal for Next 16 static analysis; keep in sync with SEO_REVALIDATE_SECONDS.
export const revalidate = 300;

type SearchParams = Record<string, string | string[] | undefined>;

function hasFacetParams(searchParams: SearchParams): boolean {
  const keys = Object.keys(searchParams).filter((key) => {
    const value = searchParams[key];
    if (value == null) return false;
    if (Array.isArray(value)) return value.some((item) => String(item).trim() !== "");
    return String(value).trim() !== "";
  });
  if (keys.length === 0) return false;
  if (keys.length === 1 && keys[0] === "city") {
    const city = Array.isArray(searchParams.city) ? searchParams.city[0] : searchParams.city;
    return Boolean(city && city.toLowerCase() !== "multan");
  }
  return true;
}

export async function generateMetadata(
  props: {
    searchParams: Promise<SearchParams>;
  }
): Promise<Metadata> {
  const searchParams = await props.searchParams;
  const faceted = hasFacetParams(searchParams);
  const cityOnly =
    Object.keys(searchParams).length === 1 &&
    String(Array.isArray(searchParams.city) ? searchParams.city[0] : searchParams.city || "")
      .toLowerCase() === "multan";

  const noindex = faceted && !cityOnly;

  return {
    title: "Properties",
    description: "Browse published homes, plots, and commercial property on Bharwana Estates.",
    // Filtered pages (e.g. ?city=Lahore) are "noindex, follow" with no canonical: pointing a
    // noindexed page's canonical at /properties sends Google two conflicting signals.
    alternates: noindex
      ? undefined
      : { canonical: cityOnly ? absoluteUrl("/properties-in-multan") : absoluteUrl("/properties") },
    robots: noindex ? { index: false, follow: true } : { index: true, follow: true },
  };
}

export default async function PropertiesPage() {
  const initial = (await fetchPublicProperties()).map(toSeoSafeProperty);

  return (
    <>
      {initial.length > 0 ? <JsonLd data={itemListJsonLd("Properties", initial)} /> : null}
      <Suspense fallback={<GridSkeleton />}>
        <PropertiesExplorer initialProperties={initial} />
      </Suspense>
    </>
  );
}
