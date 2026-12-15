import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { clientIp, limit, tooMany } from "@/lib/rate-limit";
import { buildSearchIndex, type PopularSearch, type SearchIndex } from "@/lib/search-index";
import { propertyPath } from "@/lib/seo/slug";
import { fetchPublicProperties } from "@/lib/server/properties";

/** Counts of places people picked in the location search (written only by this route). */
const STATS_COLLECTION = "searchStats";
const POPULAR_LIMIT = 8;
/** Pakistan bounding box: anything outside is not a place we list. */
const PK_BOUNDS = { south: 23.5, north: 37.2, west: 60.8, east: 77.9 };
const LABEL_RE = /^[\p{L}\p{N} .,'()&/-]{2,60}$/u;

function statId(label: string): string {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

async function fetchPopular(): Promise<PopularSearch[]> {
  const snap = await getAdminDb()
    .collection(STATS_COLLECTION)
    .orderBy("count", "desc")
    .limit(POPULAR_LIMIT)
    .get();
  return snap.docs.map((doc) => {
    const data = doc.data();
    return {
      label: String(data.label ?? ""),
      secondary: String(data.secondary ?? ""),
      latitude: Number(data.latitude),
      longitude: Number(data.longitude),
      count: Number(data.count ?? 0),
    };
  });
}

/** Search index for the location box: our areas, our listings and the most-searched places. */
export async function GET() {
  const empty: SearchIndex = { areas: [], listings: [], popular: [] };
  if (!isFirebaseAdminConfigured()) return NextResponse.json(empty);

  const [properties, popular] = await Promise.all([
    fetchPublicProperties(500).catch(() => []),
    fetchPopular().catch(() => []),
  ]);
  const body: SearchIndex = { ...buildSearchIndex(properties, propertyPath), popular };
  return NextResponse.json(body, {
    // Shared CDN copy for 5 minutes: one Firestore read per region, not one per visitor.
    headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
  });
}

/** Counts one pick of a place. Each visitor counts a place at most once an hour. */
export async function POST(request: Request) {
  let body: { label?: unknown; secondary?: unknown; latitude?: unknown; longitude?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const label = String(body.label ?? "").replace(/\s+/g, " ").trim();
  const secondary = String(body.secondary ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  if (
    !LABEL_RE.test(label) ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < PK_BOUNDS.south ||
    latitude > PK_BOUNDS.north ||
    longitude < PK_BOUNDS.west ||
    longitude > PK_BOUNDS.east
  ) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const id = statId(label);
  // A label with no Latin letters or digits (e.g. Urdu script) has no usable id.
  if (!id) return NextResponse.json({ ok: false }, { status: 400 });
  const ip = clientIp(request);
  const overall = await limit("search-stat", ip, 30, 10 * 60_000);
  if (!overall.ok) return tooMany(overall.retryAfter);
  const perPlace = await limit("search-stat-place", `${ip}:${id}`, 1, 60 * 60_000);
  if (!perPlace.ok || !isFirebaseAdminConfigured()) return NextResponse.json({ ok: true });

  await getAdminDb()
    .collection(STATS_COLLECTION)
    .doc(id)
    .set(
      {
        label,
        secondary: LABEL_RE.test(secondary) ? secondary : "",
        latitude,
        longitude,
        count: FieldValue.increment(1),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  return NextResponse.json({ ok: true });
}
