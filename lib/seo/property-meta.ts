/**
 * SEO page titles and meta descriptions for property pages.
 * Built from structured listing data (size, type, area, price, features) instead of the
 * owner's free text, so every page gets a short, clean and unique title/description.
 * The listing's own title still drives the URL slug and the on-page heading.
 */
import { resolveListingArea } from "@/lib/area-units";
import { formatPkrNumber } from "@/lib/format";
import { subtypeLabel } from "@/lib/property-taxonomy";
import type { Property } from "@/lib/types";

export const SEO_TITLE_MAX = 60;
export const SEO_DESCRIPTION_MIN = 140;
export const SEO_DESCRIPTION_MAX = 160;

const SQFT_PER_MARLA = 225;

export type PropertyMetaInput = Pick<
  Property,
  | "id"
  | "title"
  | "description"
  | "purpose"
  | "category"
  | "subtype"
  | "price"
  | "areaSqft"
  | "areaValue"
  | "areaUnit"
  | "bedrooms"
  | "bathrooms"
  | "address"
  | "city"
  | "featureTags"
>;

/** Collapses double spaces and accidental repeated words ("Luxury Luxury"). */
export function cleanListingTitle(title: string): string {
  return title
    .replace(/\s+/g, " ")
    .replace(/\b(\w+)(\s+\1\b)+/gi, "$1")
    .trim();
}

function trimNumber(value: number, digits: number): string {
  return value.toFixed(digits).replace(/\.?0+$/, "");
}

/** "1 Kanal", "10 Marla", "7.5 Marla"; empty when the area is missing. */
export function propertySizeLabel(input: Pick<Property, "areaSqft" | "areaValue" | "areaUnit">): string {
  const { areaSqft } = resolveListingArea(input);
  if (!Number.isFinite(areaSqft) || areaSqft <= 0) return "";
  const marla = areaSqft / SQFT_PER_MARLA;
  const kanal = marla / 20;
  // Whole or half Kanals read as Kanal (1, 1.5, 2); anything else stays in Marla (e.g. 32 Marla).
  if (marla >= 20 && Math.abs(kanal * 2 - Math.round(kanal * 2)) < 0.01) {
    return `${trimNumber(Math.round(kanal * 2) / 2, 1)} Kanal`;
  }
  // Sizes are often typed loosely (1150 sqft for 5 Marla): snap to the nearest half Marla when close.
  const half = Math.round(marla * 2) / 2;
  return `${trimNumber(Math.abs(marla - half) <= 0.2 ? half : Math.round(marla * 10) / 10, 1)} Marla`;
}

function typeLabel(input: PropertyMetaInput): string {
  if (input.subtype === "RESIDENTIAL_PLOT") return "Plot";
  if (input.subtype) return subtypeLabel(input.category, input.subtype);
  if (input.category === "PLOTS") return "Plot";
  if (input.category === "COMMERCIAL") return "Commercial Property";
  return "House";
}

function compactPrice(price: number, rent: boolean): string {
  if (!Number.isFinite(price) || price <= 0) return "";
  let label: string;
  if (price >= 10_000_000) label = `PKR ${trimNumber(price / 10_000_000, 2)} Crore`;
  else if (price >= 100_000) label = `PKR ${trimNumber(price / 100_000, 1)} Lakh`;
  else label = `PKR ${formatPkrNumber(price)}`;
  return rent ? `${label}/month` : label;
}

const SECTOR_RE = /\bSector\s*[-–]?\s*([A-Z])\s*-?\s*(\d)?\b/i;
/** Blocks of Buch Villas, Multan. */
const BLOCK_RE = /\b(Manik|Manic|Hamid)\s+Block\b/i;
const PLACE_RE = /\b((?:[a-z]+\s+){0,2}(?:road|town|colony|bypass|cantt|chowk|society|city))\b/i;
const PLACE_STOPWORDS = new Set(["near", "main", "on", "the", "to", "at", "adjacent", "opposite", "from", "of", "in"]);

function titleCase(text: string): string {
  return text.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function sectorOf(text: string): string | null {
  const match = text.match(SECTOR_RE);
  return match ? `${match[1]!.toUpperCase()}${match[2] ?? ""}` : null;
}

/** Short locality without the city: "DHA Sector O", "Buch Villas Manik Block", "Zakariya Town". */
export function propertyLocality(input: Pick<Property, "address" | "title" | "city">): string {
  const address = (input.address || "").replace(/\s+/g, " ").trim();
  const title = input.title || "";
  const text = `${address} ${title}`;

  if (/\bDHA\b/i.test(text)) {
    // Address first: the title is free text and has been seen to name a different sector.
    const sector = sectorOf(address) ?? sectorOf(title);
    return sector ? `DHA Sector ${sector}` : "DHA";
  }
  const block = text.match(BLOCK_RE)?.[1];
  if (block) return `Buch Villas ${/^manic$/i.test(block) ? "Manik" : titleCase(block)} Block`;
  if (/\bBuch\s+Villas?\b/i.test(text)) return "Buch Villas";

  // Otherwise a named road, town or colony from the address, then the title.
  for (const source of [address, title]) {
    const match = source.match(PLACE_RE)?.[1];
    if (!match) continue;
    const words = match.split(/\s+/);
    while (words.length > 1 && PLACE_STOPWORDS.has(words[0]!.toLowerCase())) words.shift();
    const place = titleCase(words.join(" "));
    if (place.toLowerCase() !== (input.city || "").toLowerCase()) return place;
  }
  return "";
}

/** `adjective` features read naturally before the type in a title ("1 Kanal Corner Plot"). */
const FEATURE_PATTERNS: { label: string; re: RegExp; adjective?: boolean }[] = [
  { label: "Corner", re: /\bcorner\b/i, adjective: true },
  { label: "Park Facing", re: /\bpark[\s-]*facing\b/i, adjective: true },
  { label: "Brand New", re: /\bbrand[\s-]*new\b/i, adjective: true },
  { label: "Grey Structure", re: /\bgr[ae]y[\s-]*structure\b/i, adjective: true },
  { label: "Semi-Furnished", re: /\bsemi[\s-]*furnished\b/i, adjective: true },
  { label: "Furnished", re: /(?<!semi[\s-]*)\bfurnished\b/i, adjective: true },
  { label: "Spanish Style", re: /\bspanish\b/i, adjective: true },
  { label: "Triple Storey", re: /\btriple[\s-]*stor(e)?y\b/i, adjective: true },
  { label: "Double Storey", re: /\bdouble[\s-]*stor(e)?y\b/i, adjective: true },
  { label: "Near Main Road", re: /\b(near|on)\s+(the\s+)?(\d+[\s-]*ft\s+)?main\s+(road|boulevard)\b/i },
  { label: "Near Commercial Market", re: /\bnear\s+(to\s+)?commercial\b/i },
  { label: "Solar System", re: /\bsolar\b/i },
];

function matchFeatures(input: Pick<Property, "title" | "featureTags" | "description">, adjectivesOnly: boolean): string[] {
  const text = [input.title, ...(input.featureTags ?? []), input.description].filter(Boolean).join(" ");
  const found: string[] = [];
  for (const { label, re, adjective } of FEATURE_PATTERNS) {
    if (found.length >= 3) break;
    if (adjectivesOnly && !adjective) continue;
    if (label === "Furnished" && found.includes("Semi-Furnished")) continue;
    if (re.test(text)) found.push(label);
  }
  return found;
}

/** Plain-ASCII key features found in the title, tags or description (max 3). */
export function propertyFeatures(input: Pick<Property, "title" | "featureTags" | "description">): string[] {
  return matchFeatures(input, false);
}

function titleVariants(input: PropertyMetaInput, feature: string, ref: string): string[] {
  const rent = input.purpose === "RENT";
  const size = propertySizeLabel(input);
  const type = typeLabel(input);
  const place = propertyLocality(input);
  const city = input.city || "Multan";
  const where = place ? `${place}, ${city}` : city;
  const price = compactPrice(input.price, rent);
  const head = [size, feature, type].filter(Boolean).join(" ");
  const tail = [price, ref].filter(Boolean).join(", ");
  const withTail = (text: string) => (tail ? `${text} – ${tail}` : text);
  return [
    withTail(`${head} for ${rent ? "Rent" : "Sale"} in ${where}`),
    withTail(`${head} in ${where}`),
    withTail(`${head}, ${place ? `${place} ` : ""}${city}`),
    [`${head} in ${where}`, ref].filter(Boolean).join(", "),
    [`${head}, ${place || city}`, ref].filter(Boolean).join(", "),
  ];
}

/** First variant that fits; otherwise the shortest one. */
function pickTitle(variants: string[]): string {
  return (
    variants.find((variant) => variant.length <= SEO_TITLE_MAX) ??
    [...variants].sort((a, b) => a.length - b.length)[0]!
  );
}

function shortRef(id: string): string {
  return `Ref ${id.replace(/\D/g, "").slice(-4) || id.slice(-4)}`;
}

export type PropertySeoText = { title: string; description: string };

/**
 * Titles and descriptions for every listing at once, so clashes can be resolved:
 * a listing whose title matches another first gets a key feature (corner, park facing…),
 * and if it still matches, a short reference number from its id.
 */
export function buildPropertySeoText(listings: PropertyMetaInput[]): Map<string, PropertySeoText> {
  const titles = new Map<string, string>();
  const needsRef = new Set<string>();

  const groupBy = (ids: string[], titleFor: (item: PropertyMetaInput) => string) => {
    const groups = new Map<string, PropertyMetaInput[]>();
    for (const item of listings.filter((row) => ids.includes(row.id))) {
      const title = titleFor(item);
      titles.set(item.id, title);
      const key = title.toLowerCase();
      groups.set(key, [...(groups.get(key) ?? []), item]);
    }
    return [...groups.values()].filter((group) => group.length > 1).flat().map((item) => item.id);
  };

  const allIds = listings.map((item) => item.id);
  const clashing = groupBy(allIds, (item) => pickTitle(titleVariants(item, "", "")));
  const stillClashing = groupBy(clashing, (item) =>
    pickTitle(titleVariants(item, matchFeatures(item, true)[0] ?? "", "")),
  );
  for (const id of stillClashing) needsRef.add(id);
  groupBy(stillClashing, (item) =>
    pickTitle(titleVariants(item, matchFeatures(item, true)[0] ?? "", shortRef(item.id))),
  );

  const result = new Map<string, PropertySeoText>();
  for (const item of listings) {
    result.set(item.id, {
      title: titles.get(item.id) ?? pickTitle(titleVariants(item, "", "")),
      description: propertyMetaDescription(item, needsRef.has(item.id)),
    });
  }
  return result;
}

/** 140–160 character description from structured data (never the owner's raw text). */
export function propertyMetaDescription(input: PropertyMetaInput, withRef = false): string {
  const rent = input.purpose === "RENT";
  const size = propertySizeLabel(input);
  const type = typeLabel(input).toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
  const place = propertyLocality(input);
  const city = input.city || "Multan";
  const where = place ? `${place}, ${city}` : city;
  const priceFull =
    Number.isFinite(input.price) && input.price > 0
      ? `PKR ${formatPkrNumber(input.price)}${rent ? " a month" : ""}`
      : "";

  const core = `${[size, type].filter(Boolean).join(" ")} for ${rent ? "rent" : "sale"} in ${where}${
    priceFull ? ` at ${priceFull}` : ""
  }.`;

  const features = propertyFeatures(input).slice(0, 2);
  const isHome = (input.category ?? "HOME") === "HOME";
  const specs =
    isHome && input.bedrooms > 0
      ? `${input.bedrooms} bed${input.bedrooms > 1 ? "s" : ""}${
          input.bathrooms > 0 ? `, ${input.bathrooms} bath${input.bathrooms > 1 ? "s" : ""}` : ""
        }.`
      : "";

  const optional = [
    withRef ? `${shortRef(input.id)}.` : "",
    features.length ? `Features: ${features.join(", ").toLowerCase()}.` : "",
    specs,
    "Call Bharwana Estates to book a visit.",
    "Verified details and photos.",
    "Trusted local dealers.",
    "Prime location.",
  ].filter(Boolean);

  let text = core;
  for (const part of optional) {
    const next = `${text} ${part}`;
    if (next.length <= SEO_DESCRIPTION_MAX) text = next;
    if (text.length >= SEO_DESCRIPTION_MIN) break;
  }
  if (text.length > SEO_DESCRIPTION_MAX) {
    text = `${text.slice(0, SEO_DESCRIPTION_MAX - 1).replace(/\s+\S*$/, "")}.`;
  }
  return text;
}
