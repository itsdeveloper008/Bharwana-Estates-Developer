/**
 * Consistency checks for the listing form: the size in the title must match the area,
 * the sector in the title must match the address/description, and the map pin must be
 * the property's real location (never a city-centre default).
 */
import { toAreaSqft, type AreaUnitId } from "@/lib/area-units";
import { CITY_COORDS } from "@/lib/map";

const SQFT_PER_MARLA = 225;
/** DHA and Buch Villas use 225 sqft; older Multan areas still count a Marla as 250–272 sqft. */
const OLDER_AREA_MARLA_SQFT = [225, 250, 270, 272.25];
const STANDARD_SCHEME_RE = /\b(DHA|Buch\s+Villas?|Manik|Manic|Hamid)\b/i;
/** Allowed gap between the title's size and the entered area (typing slack, e.g. 1150 vs 1125 sqft). */
const SIZE_TOLERANCE = 0.08;

function trimNumber(value: number): string {
  return value.toFixed(1).replace(/\.0$/, "");
}

/** Message when the title's "N Marla" / "N Kanal" disagrees with the entered area; otherwise null. */
export function titleSizeMismatch(
  title: string,
  areaValue: number,
  areaUnit: AreaUnitId | string,
  address = "",
): string | null {
  const match = title.match(/(\d+(?:\.\d+)?)\s*(marla|kanal)\b/i);
  if (!match) return null;
  const amount = Number(match[1]);
  const titleMarla = match[2]!.toLowerCase() === "kanal" ? amount * 20 : amount;
  const areaSqft = toAreaSqft(areaValue, areaUnit);
  if (!Number.isFinite(areaSqft) || areaSqft <= 0 || titleMarla <= 0) return null;
  const marlaSizes = STANDARD_SCHEME_RE.test(`${title} ${address}`) ? [SQFT_PER_MARLA] : OLDER_AREA_MARLA_SQFT;
  const fits = marlaSizes.some(
    (perMarla) => Math.abs(areaSqft / perMarla - titleMarla) / titleMarla <= SIZE_TOLERANCE,
  );
  if (fits) return null;
  const areaMarla = areaSqft / SQFT_PER_MARLA;
  return `The title says ${match[1]} ${match[2]} but the area is ${trimNumber(areaMarla)} Marla (${Math.round(
    areaSqft,
  ).toLocaleString("en-PK")} sqft). Make them match.`;
}

const SECTOR_RE = /\bSector\s*[-–]?\s*([A-Z])\s*-?\s*(\d)?(?![A-Za-z])/gi;

/** Sector codes named in free text: "Sector B-1" → "B1", "Sector-O" → "O". */
export function sectorsIn(text: string): string[] {
  return [...text.matchAll(SECTOR_RE)].map((m) => `${m[1]!.toUpperCase()}${m[2] ?? ""}`);
}

/**
 * Message when the title names one sector and the address or description only names others
 * (e.g. title "Sector G", description "Sector I"); otherwise null.
 */
export function sectorMismatch(title: string, address: string, description: string): string | null {
  const titleSector = sectorsIn(title)[0];
  if (!titleSector) return null;
  for (const [label, text] of [
    ["address", address],
    ["description", description],
  ] as const) {
    const named = sectorsIn(text);
    if (named.length > 0 && !named.includes(titleSector)) {
      return `The title says Sector ${titleSector} but the ${label} says Sector ${named[0]}. Make them match.`;
    }
  }
  return null;
}

/** True when the pin sits on a city's default centre point instead of the property. */
export function isDefaultCityPin(latitude: number, longitude: number): boolean {
  return Object.values(CITY_COORDS).some(
    (city) => Math.abs(city.latitude - latitude) < 0.0005 && Math.abs(city.longitude - longitude) < 0.0005,
  );
}

export const DEFAULT_PIN_MESSAGE =
  "Move the pin to the property's exact location. The city centre can't be saved.";
