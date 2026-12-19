import { propertySizeLabel } from "@/lib/seo/property-meta";
import type { ListingPurpose, Property, PropertyCategory } from "@/lib/types";

export type SeoLandingFilter = {
  city?: string;
  purpose?: ListingPurpose;
  category?: PropertyCategory;
  /** Case-insensitive substring match against address + title */
  areaQuery?: string;
  /** DHA Multan sector code ("M", "B1"): the listing must mention DHA and that sector. */
  sector?: string;
  /** Exact size label from `propertySizeLabel` ("5 Marla", "1 Kanal"). */
  size?: string;
};

export type SeoLanding = {
  slug: string;
  h1: string;
  /** Page title before the " | Bharwana Estates" suffix: keep to 41 characters or fewer. */
  title: string;
  description: string;
  intro: string;
  filter: SeoLandingFilter;
  relatedSlugs: string[];
  /** Below this many listings the page 404s and stays out of the sitemap (thin content). */
  minListings?: number;
  /** Shows the DHA Multan sector directory (sector, listings, starting price, link). */
  sectorDirectory?: boolean;
};

/** DHA Multan sectors that can get their own page once they have enough listings. */
export const DHA_SECTORS = [
  "A", "B1", "B2", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M",
  "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "W1", "W2", "Y", "Z",
] as const;

/** Sector pages need at least this many listings to be worth indexing. */
export const SECTOR_MIN_LISTINGS = 3;

export const dhaSectorSlug = (sector: string) => `dha-multan-sector-${sector.toLowerCase()}`;

const SECTOR_LANDINGS: SeoLanding[] = DHA_SECTORS.map((sector) => ({
  slug: dhaSectorSlug(sector),
  h1: `DHA Multan Sector ${sector}: Plots & Houses for Sale`,
  title: `DHA Multan Sector ${sector} Plots & Houses`,
  description: `Plots and houses for sale in DHA Multan Sector ${sector}, with asking prices by size from owners and verified dealers.`,
  intro: `Every plot and house currently listed in Sector ${sector} of DHA Multan on Bharwana Estates. Compare asking prices by plot size, open a listing for photos and its map location, and contact the owner or dealer directly.`,
  filter: { city: "Multan", sector },
  relatedSlugs: ["dha-multan", "plots-for-sale-in-dha-multan", "houses-for-sale-in-dha-multan"],
  minListings: SECTOR_MIN_LISTINGS,
  sectorDirectory: true,
}));

export const SEO_LANDINGS: SeoLanding[] = [
  {
    slug: "properties-in-multan",
    h1: "Properties for Sale & Rent in Multan",
    title: "Properties for Sale & Rent in Multan",
    description:
      "Browse homes, plots, and commercial property for sale and rent in Multan from direct owners and verified dealers.",
    intro:
      "Every published Multan listing on Bharwana Estates in one place: houses, plots, and commercial spaces from direct owners and verified dealers, each with photos, an asking price, and a map location.",
    filter: { city: "Multan" },
    relatedSlugs: [
      "houses-for-sale-in-multan",
      "plots-for-sale-in-multan",
      "dha-multan",
      "buch-villas-multan",
      "houses-for-rent-in-multan",
      "commercial-property-in-multan",
    ],
  },
  {
    slug: "houses-for-sale-in-multan",
    h1: "Houses for Sale in Multan",
    title: "Houses for Sale in Multan",
    description: "Houses for sale in Multan from direct owners and verified dealers, with asking prices by size.",
    intro:
      "Houses for sale across Multan, from 5 marla homes to 1 kanal and larger. Each listing shows its asking price, size, photos, and exact map location.",
    filter: { city: "Multan", purpose: "SALE", category: "HOME" },
    relatedSlugs: [
      "5-marla-houses-for-sale-in-multan",
      "1-kanal-houses-for-sale-in-multan",
      "houses-for-sale-in-dha-multan",
      "houses-for-sale-in-buch-villas-multan",
      "houses-for-rent-in-multan",
    ],
  },
  {
    slug: "5-marla-houses-for-sale-in-multan",
    h1: "5 Marla Houses for Sale in Multan",
    title: "5 Marla Houses for Sale in Multan",
    description: "5 marla houses for sale in Multan with asking prices, photos, and map locations from owners and dealers.",
    intro:
      "5 marla houses currently for sale in Multan on Bharwana Estates. Compare asking prices across neighbourhoods and contact the owner or dealer directly from any listing.",
    filter: { city: "Multan", purpose: "SALE", category: "HOME", size: "5 Marla" },
    relatedSlugs: ["houses-for-sale-in-multan", "5-marla-houses-for-sale-in-buch-villas-multan", "1-kanal-houses-for-sale-in-multan"],
    minListings: 3,
  },
  {
    slug: "1-kanal-houses-for-sale-in-multan",
    h1: "1 Kanal Houses for Sale in Multan",
    title: "1 Kanal Houses for Sale in Multan",
    description: "1 kanal houses for sale in Multan, including DHA Multan, with asking prices and photos from owners and dealers.",
    intro:
      "1 kanal houses currently for sale in Multan on Bharwana Estates, most of them in DHA Multan. Compare asking prices and open any listing for photos and its map location.",
    filter: { city: "Multan", purpose: "SALE", category: "HOME", size: "1 Kanal" },
    relatedSlugs: ["1-kanal-houses-for-sale-in-dha-multan", "houses-for-sale-in-multan", "5-marla-houses-for-sale-in-multan"],
    minListings: 3,
  },
  {
    slug: "plots-for-sale-in-multan",
    h1: "Plots for Sale in Multan",
    title: "Plots for Sale in Multan",
    description: "Residential plots for sale in Multan with asking prices by size from owners and verified dealers.",
    intro:
      "Residential plots for sale in Multan on Bharwana Estates, from 5 marla to 1 kanal and larger. Compare asking prices by size and location before you contact the seller.",
    filter: { city: "Multan", purpose: "SALE", category: "PLOTS" },
    relatedSlugs: ["plots-for-sale-in-dha-multan", "1-kanal-plots-for-sale-in-dha-multan", "5-marla-plots-for-sale-in-dha-multan", "dha-multan"],
  },
  {
    slug: "commercial-property-in-multan",
    h1: "Commercial Property in Multan",
    title: "Commercial Property in Multan",
    description: "Shops, offices, and commercial property in Multan on Bharwana Estates.",
    intro: "Commercial listings in Multan for businesses and investors comparing location, size, and price.",
    filter: { city: "Multan", category: "COMMERCIAL" },
    relatedSlugs: ["properties-in-multan", "plots-for-sale-in-multan"],
  },
  {
    slug: "houses-for-rent-in-multan",
    h1: "Houses for Rent in Multan",
    title: "Houses for Rent in Multan",
    description: "Houses for rent in Multan with clear monthly rent from owners and verified dealers.",
    intro: "Rental homes in Multan with clear monthly rent, photos, and map locations.",
    filter: { city: "Multan", purpose: "RENT", category: "HOME" },
    relatedSlugs: ["properties-in-multan", "houses-for-sale-in-multan"],
  },
  {
    slug: "dha-multan",
    h1: "DHA Multan Property for Sale: Plots & Houses",
    title: "DHA Multan Plots & Houses for Sale",
    description: "Plots and houses for sale in DHA Multan, sector by sector, with asking prices by size from owners and dealers.",
    intro:
      "All DHA Multan listings on Bharwana Estates, organised by sector. Use the sector directory to see how many plots and houses are listed in each sector and where prices start, then open a sector page for its listings and prices by plot size.",
    filter: { city: "Multan", areaQuery: "dha" },
    relatedSlugs: [
      "plots-for-sale-in-dha-multan",
      "houses-for-sale-in-dha-multan",
      "1-kanal-houses-for-sale-in-dha-multan",
      "1-kanal-plots-for-sale-in-dha-multan",
      "5-marla-plots-for-sale-in-dha-multan",
    ],
    sectorDirectory: true,
  },
  {
    slug: "plots-for-sale-in-dha-multan",
    h1: "Plots for Sale in DHA Multan",
    title: "Plots for Sale in DHA Multan",
    description: "Residential plots for sale in DHA Multan by sector and size, with asking prices from owners and dealers.",
    intro:
      "Residential plots for sale in DHA Multan on Bharwana Estates. Compare asking prices for 5 marla, 10 marla, and 1 kanal plots, or jump to a sector from the directory below.",
    filter: { city: "Multan", areaQuery: "dha", purpose: "SALE", category: "PLOTS" },
    relatedSlugs: ["1-kanal-plots-for-sale-in-dha-multan", "5-marla-plots-for-sale-in-dha-multan", "10-marla-plots-for-sale-in-dha-multan", "houses-for-sale-in-dha-multan", "dha-multan"],
    minListings: 3,
    sectorDirectory: true,
  },
  {
    slug: "1-kanal-plots-for-sale-in-dha-multan",
    h1: "1 Kanal Plots for Sale in DHA Multan",
    title: "1 Kanal Plots for Sale in DHA Multan",
    description: "1 kanal residential plots for sale in DHA Multan by sector, with asking prices from owners and dealers.",
    intro: "1 kanal residential plots currently for sale in DHA Multan on Bharwana Estates, with the sector and asking price for each.",
    filter: { city: "Multan", areaQuery: "dha", purpose: "SALE", category: "PLOTS", size: "1 Kanal" },
    relatedSlugs: ["plots-for-sale-in-dha-multan", "10-marla-plots-for-sale-in-dha-multan", "5-marla-plots-for-sale-in-dha-multan", "dha-multan"],
    minListings: 3,
    sectorDirectory: true,
  },
  {
    slug: "10-marla-plots-for-sale-in-dha-multan",
    h1: "10 Marla Plots for Sale in DHA Multan",
    title: "10 Marla Plots for Sale in DHA Multan",
    description: "10 marla residential plots for sale in DHA Multan by sector, with asking prices from owners and dealers.",
    intro: "10 marla residential plots currently for sale in DHA Multan on Bharwana Estates, with the sector and asking price for each.",
    filter: { city: "Multan", areaQuery: "dha", purpose: "SALE", category: "PLOTS", size: "10 Marla" },
    relatedSlugs: ["plots-for-sale-in-dha-multan", "1-kanal-plots-for-sale-in-dha-multan", "5-marla-plots-for-sale-in-dha-multan", "dha-multan"],
    minListings: 3,
    sectorDirectory: true,
  },
  {
    slug: "5-marla-plots-for-sale-in-dha-multan",
    h1: "5 Marla Plots for Sale in DHA Multan",
    title: "5 Marla Plots for Sale in DHA Multan",
    description: "5 marla residential plots for sale in DHA Multan by sector, with asking prices from owners and dealers.",
    intro: "5 marla residential plots currently for sale in DHA Multan on Bharwana Estates, with the sector and asking price for each.",
    filter: { city: "Multan", areaQuery: "dha", purpose: "SALE", category: "PLOTS", size: "5 Marla" },
    relatedSlugs: ["plots-for-sale-in-dha-multan", "10-marla-plots-for-sale-in-dha-multan", "1-kanal-plots-for-sale-in-dha-multan", "dha-multan"],
    minListings: 3,
    sectorDirectory: true,
  },
  {
    slug: "houses-for-sale-in-dha-multan",
    h1: "Houses for Sale in DHA Multan",
    title: "Houses for Sale in DHA Multan",
    description: "Houses for sale in DHA Multan by sector and size, with asking prices, photos, and map locations.",
    intro:
      "Houses for sale in DHA Multan on Bharwana Estates, from 5 marla homes to 1 kanal and larger. Each listing shows its sector, asking price, photos, and map location.",
    filter: { city: "Multan", areaQuery: "dha", purpose: "SALE", category: "HOME" },
    relatedSlugs: ["1-kanal-houses-for-sale-in-dha-multan", "plots-for-sale-in-dha-multan", "dha-multan", "houses-for-sale-in-buch-villas-multan"],
    minListings: 3,
    sectorDirectory: true,
  },
  {
    slug: "1-kanal-houses-for-sale-in-dha-multan",
    h1: "1 Kanal Houses for Sale in DHA Multan",
    title: "1 Kanal Houses for Sale in DHA Multan",
    description: "1 kanal houses for sale in DHA Multan by sector, with asking prices, photos, and map locations.",
    intro: "1 kanal houses currently for sale in DHA Multan on Bharwana Estates, with the sector, asking price, and photos for each.",
    filter: { city: "Multan", areaQuery: "dha", purpose: "SALE", category: "HOME", size: "1 Kanal" },
    relatedSlugs: ["houses-for-sale-in-dha-multan", "1-kanal-plots-for-sale-in-dha-multan", "1-kanal-houses-for-sale-in-multan", "dha-multan"],
    minListings: 3,
    sectorDirectory: true,
  },
  {
    slug: "buch-villas-multan",
    h1: "Buch Villas Multan: Houses & Plots for Sale",
    title: "Buch Villas Multan Houses & Plots",
    description: "Houses and plots for sale and rent in Buch Villas (Buch Executive Villas), Multan, with asking prices.",
    intro:
      "Listings in Buch Villas, also known as Buch Executive Villas, Multan: houses and plots with asking prices, photos, and map locations from owners and verified dealers.",
    filter: { city: "Multan", areaQuery: "buch" },
    relatedSlugs: ["houses-for-sale-in-buch-villas-multan", "5-marla-houses-for-sale-in-buch-villas-multan", "dha-multan", "houses-for-sale-in-multan"],
  },
  {
    slug: "houses-for-sale-in-buch-villas-multan",
    h1: "Houses for Sale in Buch Villas Multan",
    title: "Houses for Sale in Buch Villas Multan",
    description: "Houses for sale in Buch Villas (Buch Executive Villas), Multan, with asking prices by size, photos, and map locations.",
    intro:
      "Houses for sale in Buch Villas, Multan on Bharwana Estates, including Manik Block and Phase 1 and 2. Compare asking prices by size and contact the owner or dealer directly.",
    filter: { city: "Multan", areaQuery: "buch", purpose: "SALE", category: "HOME" },
    relatedSlugs: ["5-marla-houses-for-sale-in-buch-villas-multan", "buch-villas-multan", "houses-for-sale-in-dha-multan", "houses-for-sale-in-multan"],
    minListings: 3,
  },
  {
    slug: "5-marla-houses-for-sale-in-buch-villas-multan",
    h1: "5 Marla Houses for Sale in Buch Villas Multan",
    title: "5 Marla Houses in Buch Villas Multan",
    description: "5 marla houses for sale in Buch Villas, Multan, with asking prices, photos, and map locations.",
    intro: "5 marla houses currently for sale in Buch Villas, Multan on Bharwana Estates, with the asking price and photos for each.",
    filter: { city: "Multan", areaQuery: "buch", purpose: "SALE", category: "HOME", size: "5 Marla" },
    relatedSlugs: ["houses-for-sale-in-buch-villas-multan", "5-marla-houses-for-sale-in-multan", "buch-villas-multan"],
    minListings: 3,
  },
  {
    slug: "bosan-road-multan",
    h1: "Properties on Bosan Road Multan",
    title: "Properties on Bosan Road Multan",
    description: "Listings along Bosan Road, Multan on Bharwana Estates.",
    intro: "Homes and plots near Bosan Road with transparent listing detail.",
    filter: { city: "Multan", areaQuery: "bosan" },
    relatedSlugs: ["properties-in-multan", "gulgasht-multan", "buch-villas-multan"],
  },
  {
    slug: "gulgasht-multan",
    h1: "Properties in Gulgasht Multan",
    title: "Properties in Gulgasht Multan",
    description: "Homes in Gulgasht Colony, Multan on Bharwana Estates.",
    intro: "Published homes in Gulgasht and nearby Multan neighbourhoods.",
    filter: { city: "Multan", areaQuery: "gulgasht" },
    relatedSlugs: ["properties-in-multan", "cantt-multan", "houses-for-sale-in-multan"],
  },
  {
    slug: "cantt-multan",
    h1: "Properties in Multan Cantt",
    title: "Properties in Multan Cantt",
    description: "Homes and plots in Multan Cantonment on Bharwana Estates.",
    intro: "Listings in Multan Cantt with verified presentation and clear pricing.",
    filter: { city: "Multan", areaQuery: "cantt" },
    relatedSlugs: ["properties-in-multan", "gulgasht-multan", "houses-for-sale-in-multan"],
  },
  ...SECTOR_LANDINGS,
];

export function getSeoLanding(slug: string): SeoLanding | undefined {
  return SEO_LANDINGS.find((item) => item.slug === slug);
}

/** "Sector M", "Sector-B1", "sector b 1" → "M" / "B1"; null when the listing names no DHA sector. */
export function dhaSectorOf(property: Pick<Property, "title" | "address">): string | null {
  const text = `${property.title} ${property.address}`;
  if (!/\bdha\b/i.test(text)) return null;
  const match = /\bsector[\s\-–]*([a-z])[\s\-–]?(\d)?\b/i.exec(text);
  return match ? `${match[1]!.toUpperCase()}${match[2] ?? ""}` : null;
}

export function matchLandingProperties(properties: Property[], filter: SeoLandingFilter): Property[] {
  return properties.filter((property) => {
    if (property.status !== "PUBLISHED") return false;
    if (filter.city && property.city.toLowerCase() !== filter.city.toLowerCase()) return false;
    if (filter.purpose && (property.purpose ?? "SALE") !== filter.purpose) return false;
    if (filter.category && (property.category ?? "HOME") !== filter.category) return false;
    if (filter.areaQuery) {
      const hay = `${property.title} ${property.address}`.toLowerCase();
      if (!hay.includes(filter.areaQuery.toLowerCase())) return false;
    }
    if (filter.sector && dhaSectorOf(property) !== filter.sector) return false;
    if (filter.size && propertySizeLabel(property) !== filter.size) return false;
    return true;
  });
}

/** True when the landing has enough listings to be published and indexed. */
export function landingHasEnough(landing: SeoLanding, matches: Property[]): boolean {
  return matches.length >= (landing.minListings ?? 1);
}

const formatPkrShort = (n: number) =>
  n >= 10_000_000
    ? `${(n / 10_000_000).toFixed(2).replace(/\.?0+$/, "")} crore`
    : n >= 100_000
      ? `${(n / 100_000).toFixed(1).replace(/\.0$/, "")} lakh`
      : n.toLocaleString("en-PK");

export function formatLandingPrice(n: number): string {
  return `PKR ${formatPkrShort(n)}`;
}

export function landingPriceSummary(properties: Property[]): string {
  if (properties.length === 0) return "";
  const prices = properties.map((p) => p.price).filter((n) => Number.isFinite(n) && n > 0);
  if (prices.length === 0) return `${properties.length} published listing${properties.length === 1 ? "" : "s"}.`;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  if (min === max) return `${properties.length} listings from PKR ${formatPkrShort(min)}.`;
  return `${properties.length} listings from PKR ${formatPkrShort(min)} to ${formatPkrShort(max)}.`;
}

/** Meta description: live count and price range, then the landing's text, kept to 160 characters. */
export function landingMetaDescription(landing: SeoLanding, properties: Property[]): string {
  const summary = landingPriceSummary(properties);
  const full = summary ? `${summary} ${landing.description}` : landing.description;
  if (full.length <= 160) return full;
  return `${full.slice(0, 157).replace(/\s+\S*$/, "")}...`;
}

export type SizePriceRow = { size: string; kind: string; count: number; min: number; max: number };

/** Asking prices grouped by size and type ("1 Kanal" plots, "5 Marla" houses), largest groups first. */
export function landingPricesBySize(properties: Property[]): SizePriceRow[] {
  const rows = new Map<string, SizePriceRow>();
  for (const property of properties) {
    const size = propertySizeLabel(property);
    if (!size || !Number.isFinite(property.price) || property.price <= 0) continue;
    const base =
      property.category === "PLOTS" ? "Plot" : property.category === "COMMERCIAL" ? "Commercial" : "House";
    const kind = property.purpose === "RENT" ? `${base} (rent)` : base;
    const key = `${size}|${kind}`;
    const row = rows.get(key) ?? { size, kind, count: 0, min: Infinity, max: 0 };
    row.count += 1;
    row.min = Math.min(row.min, property.price);
    row.max = Math.max(row.max, property.price);
    rows.set(key, row);
  }
  return [...rows.values()].sort((a, b) => b.count - a.count || a.min - b.min);
}

export type SectorRow = { sector: string; count: number; min: number; slug: string | null };

/** DHA Multan sectors among these listings, with counts, starting price and their page when it has one. */
export function landingSectorRows(properties: Property[], allPublished: Property[]): SectorRow[] {
  const rows = new Map<string, SectorRow>();
  for (const property of properties) {
    const sector = dhaSectorOf(property);
    if (!sector) continue;
    const row = rows.get(sector) ?? { sector, count: 0, min: Infinity, slug: null };
    row.count += 1;
    if (Number.isFinite(property.price) && property.price > 0) row.min = Math.min(row.min, property.price);
    rows.set(sector, row);
  }
  for (const row of rows.values()) {
    const landing = getSeoLanding(dhaSectorSlug(row.sector));
    if (landing && landingHasEnough(landing, matchLandingProperties(allPublished, landing.filter))) {
      row.slug = landing.slug;
    }
  }
  return [...rows.values()].sort((a, b) => b.count - a.count || a.sector.localeCompare(b.sector));
}

export type LandingFaq = { question: string; answer: string };

/** Where the page's listings are, for FAQ wording ("DHA Multan Sector M", "Buch Villas Multan"). */
function landingPlace(landing: SeoLanding): string {
  const h1 = landing.h1.replace(/:.*$/, "");
  const match = / in (.+)$/i.exec(h1);
  return match ? match[1]! : h1.replace(/^Properties /i, "").replace(/ Property for Sale$/i, "");
}

/** Questions answered from the live listings on the page, so the answers stay true as listings change. */
export function landingFaqs(landing: SeoLanding, properties: Property[]): LandingFaq[] {
  const place = landingPlace(landing);
  const houses = properties.filter((p) => (p.category ?? "HOME") === "HOME").length;
  const plots = properties.filter((p) => p.category === "PLOTS").length;
  const owners = properties.filter((p) => p.listingType === "DIRECT_OWNER").length;
  const dealers = properties.length - owners;
  const bySize = landingPricesBySize(properties).filter((row) => row.count >= 2).slice(0, 3);
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

  const kind = landing.filter.category === "PLOTS" ? "plots" : landing.filter.category === "HOME" ? "houses" : "properties";
  const what = landing.filter.size ? `${landing.filter.size.toLowerCase()} ${kind}` : kind;

  const faqs: LandingFaq[] = [];
  const parts = [houses ? plural(houses, "house") : "", plots ? plural(plots, "plot") : ""].filter(Boolean);
  faqs.push({
    question: `How many ${what} are listed in ${place}?`,
    answer: `Bharwana Estates currently has ${plural(properties.length, "published listing")} on this page${parts.length ? `: ${parts.join(" and ")}` : ""}. The list updates as owners and dealers add, sell, or remove properties.`,
  });
  if (bySize.length > 0) {
    const lines = bySize.map((row) =>
      row.min === row.max
        ? `${row.size} ${row.kind.toLowerCase()}s are listed at ${formatLandingPrice(row.min)}`
        : `${row.size} ${row.kind.toLowerCase()}s are listed from ${formatLandingPrice(row.min)} to ${formatLandingPrice(row.max)}`,
    );
    faqs.push({
      question: `What is the price of ${what} in ${place}?`,
      answer: `Based on current listings: ${lines.join("; ")}. These are asking prices set by owners and dealers; the final price is agreed between buyer and seller.`,
    });
  }
  faqs.push({
    question: "Are these listings from owners or dealers?",
    answer:
      dealers === 0
        ? `All ${plural(owners, "listing")} on this page ${owners === 1 ? "is" : "are"} posted directly by owners.`
        : owners === 0
          ? `All ${plural(dealers, "listing")} on this page ${dealers === 1 ? "is" : "are"} posted by verified dealers.`
          : `${plural(owners, "listing")} on this page ${owners === 1 ? "is" : "are"} posted directly by owners and ${dealers} by verified dealers. Each listing card shows which one it is.`,
  });
  faqs.push({
    question: "How do I contact the seller or arrange a visit?",
    answer:
      "Open any listing and use Inquire to send your details, or call or WhatsApp Bharwana Estates on +92 300 1713811. Before paying, confirm ownership and transfer details with the society office.",
  });
  return faqs;
}
