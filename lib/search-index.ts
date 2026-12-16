/**
 * Location search index built from our own listings: named areas ("DHA Multan Sector M",
 * "Buch Villas Manik Block") and the listings themselves. Shared by the search API route
 * (server) and the search box (client matching).
 */
import { CITY_COORDS, pointInCityBounds } from "@/lib/map";
import type { Property } from "@/lib/types";

export type SearchArea = {
  label: string;
  city: string;
  latitude: number;
  longitude: number;
  /** Published listings in this area — used to rank "popular" when there are no search stats yet. */
  count: number;
};

export type SearchListing = {
  id: string;
  title: string;
  area: string;
  city: string;
  price: number;
  purpose?: Property["purpose"];
  latitude: number;
  longitude: number;
  path: string;
};

export type PopularSearch = {
  label: string;
  secondary: string;
  latitude: number;
  longitude: number;
  count: number;
};

export type SearchIndex = {
  areas: SearchArea[];
  listings: SearchListing[];
  popular: PopularSearch[];
};

const SECTOR_RE = /\bSector\s*[-–]?\s*([A-Z])\s*-?\s*(\d)?(?![A-Za-z])/i;
const BLOCK_RE = /\b(Manik|Manic|Hamid)\s+Block\b/i;
const PLACE_RE = /\b((?:[a-z]+\s+){0,2}(?:road|town|colony|bypass|cantt|chowk|society))\b/i;
const PLACE_STOPWORDS = new Set(["near", "main", "on", "the", "to", "at", "adjacent", "opposite", "from", "of", "in"]);

function titleCase(text: string): string {
  return text.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Clean area name for a listing, e.g. "DHA Multan Sector-M" → "DHA Multan Sector M". */
export function listingAreaLabel(property: Pick<Property, "address" | "title" | "city">): string {
  const city = property.city?.trim() || "Multan";
  const address = (property.address || "").replace(/\s+/g, " ").trim();
  const text = `${address} ${property.title || ""}`;
  if (/\bDHA\b/i.test(text)) {
    const sector = address.match(SECTOR_RE) ?? (property.title || "").match(SECTOR_RE);
    return sector ? `DHA ${city} Sector ${sector[1]!.toUpperCase()}${sector[2] ?? ""}` : `DHA ${city}`;
  }
  const block = text.match(BLOCK_RE)?.[1];
  if (block) return `Buch Villas ${/^manic$/i.test(block) ? "Manik" : titleCase(block)} Block`;
  if (/\bBuch\s+Villas?\b/i.test(text)) return `Buch Villas ${city}`;
  // Free-text addresses ("Near Northern Bypass – 600 Meter from…"): keep the road or town name.
  for (const source of [address, property.title || ""]) {
    const match = source.match(PLACE_RE)?.[1];
    if (!match) continue;
    const words = match.split(/\s+/);
    while (words.length > 1 && PLACE_STOPWORDS.has(words[0]!.toLowerCase())) words.shift();
    return titleCase(words.join(" "));
  }
  const head = address.split(/[,–-]/)[0]?.trim() ?? "";
  return head.length >= 3 && head.length <= 40 ? head : city;
}

/**
 * City-centre pins are placeholders, not real locations: leave them out of area centres.
 * ~1 km around the centre, since a pin nudged slightly off the default is still unplaced.
 */
function isPlaceholderPin(latitude: number, longitude: number): boolean {
  return Object.values(CITY_COORDS).some(
    (c) => Math.abs(c.latitude - latitude) < 0.01 && Math.abs(c.longitude - longitude) < 0.01,
  );
}

/** A sector further than this from its sibling sectors' centre has misplaced pins. */
const SECTOR_OUTLIER_KM = 8;
/** Within one area, a pin further than this from the others is a misplaced listing. */
const PIN_OUTLIER_KM = 3;

/** "DHA Multan Sector H" → "dha multan"; null for labels that are not a sector/block/phase. */
function parentAreaKey(label: string): string | null {
  const match = /^(.+?)\s+(?:sector|block|phase)\s+\S+$/i.exec(label.trim());
  return match ? match[1]!.toLowerCase() : null;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Median point: one badly placed listing cannot drag an area's centre away like a mean would. */
function centroid(pins: [number, number][]): [number, number] {
  return [median(pins.map((pin) => pin[0])), median(pins.map((pin) => pin[1]))];
}

function distanceKm(a: [number, number], b: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function buildSearchIndex(
  properties: Property[],
  pathFor: (property: Property) => string,
): Omit<SearchIndex, "popular"> {
  const public_ = properties.filter((p) => p.status === "PUBLISHED" || p.status === "RESERVED");
  const groups = new Map<string, { label: string; city: string; pins: [number, number][]; count: number }>();
  const listings: SearchListing[] = [];

  for (const property of public_) {
    const label = listingAreaLabel(property);
    const city = property.city?.trim() || "Multan";
    const key = label.toLowerCase();
    const group = groups.get(key) ?? { label, city, pins: [], count: 0 };
    group.count += 1;
    if (
      Number.isFinite(property.latitude) &&
      Number.isFinite(property.longitude) &&
      !isPlaceholderPin(property.latitude, property.longitude) &&
      pointInCityBounds(property.latitude, property.longitude, city)
    ) {
      group.pins.push([property.latitude, property.longitude]);
    }
    groups.set(key, group);
    listings.push({
      id: property.id,
      title: property.title.replace(/\s+/g, " ").trim(),
      area: label,
      city,
      price: property.price,
      purpose: property.purpose,
      latitude: property.latitude,
      longitude: property.longitude,
      path: pathFor(property),
    });
  }

  // With three or more pins, drop the ones far from the rest (copied or mis-clicked pins).
  for (const group of groups.values()) {
    if (group.pins.length < 3) continue;
    const middle = centroid(group.pins);
    const kept = group.pins.filter((pin) => distanceKm(pin, middle) <= PIN_OUTLIER_KM);
    if (kept.length > 0) group.pins = kept;
  }

  // Sibling sectors of the same scheme ("DHA Multan Sector …") locate each other's parent area.
  const siblings = new Map<string, { label: string; pins: [number, number][] }[]>();
  for (const group of groups.values()) {
    const parent = parentAreaKey(group.label);
    if (!parent || group.pins.length === 0) continue;
    siblings.set(parent, [...(siblings.get(parent) ?? []), { label: group.label, pins: group.pins }]);
  }
  /** Centre of the other sectors in the same scheme, or null when fewer than two have real pins. */
  function parentCentre(label: string): [number, number] | null {
    const parent = parentAreaKey(label);
    const others = parent ? (siblings.get(parent) ?? []).filter((item) => item.label !== label) : [];
    if (others.length < 2) return null;
    return centroid(others.map((item) => centroid(item.pins)));
  }

  const areas: SearchArea[] = [];
  for (const group of groups.values()) {
    const center = CITY_COORDS[group.city];
    const own = group.pins.length > 0 ? centroid(group.pins) : null;
    const parent = parentCentre(group.label);
    // No real pins, or pins far from every sibling sector: fall back to the scheme's centre.
    const [lat, lng] =
      own && !(parent && distanceKm(own, parent) > SECTOR_OUTLIER_KM)
        ? own
        : (parent ?? own ?? [center?.latitude ?? NaN, center?.longitude ?? NaN]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    areas.push({ label: group.label, city: group.city, latitude: lat, longitude: lng, count: group.count });
  }
  areas.sort((a, b) => b.count - a.count);
  return { areas, listings };
}

/** Lowercase words with dashes/punctuation removed: "Sector-M" → ["sector", "m"]. */
export function searchTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/(\d)\s*(marla|kanal)/g, "$1 $2")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/**
 * 0 when the query doesn't match. Every query word must start a word in the text
 * ("sector m" matches "DHA Multan Sector M"); matches at the start score higher.
 */
export function matchScore(text: string, query: string): number {
  const queryTokens = searchTokens(query);
  if (queryTokens.length === 0) return 0;
  const words = searchTokens(text);
  let score = 0;
  let lastIndex = -1;
  for (const token of queryTokens) {
    // Exact word first ("m" should pick "M", not "Multan"), then a prefix.
    let index = words.findIndex((word, i) => i > lastIndex && word === token);
    if (index < 0) index = words.findIndex((word, i) => i > lastIndex && word.startsWith(token));
    // Words may come in any order ("multan dha"), but a lone letter must follow the word before
    // it: otherwise "sector m" would match "Sector O" through the M of "Multan".
    if (index < 0 && token.length > 1) index = words.findIndex((word) => word.startsWith(token));
    if (index < 0) return 0;
    score += words[index] === token ? 3 : 2;
    if (index > lastIndex) score += 1;
    lastIndex = index;
  }
  return score + (words[0]?.startsWith(queryTokens[0]!) ? 2 : 0);
}
