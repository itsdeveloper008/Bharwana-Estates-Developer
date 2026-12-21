"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Clock, Home, Loader2, MapPin, Search, TrendingUp, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  CITY_COORDS,
  cityBoundsLiteral,
  formatScopedAddress,
  hasGoogleMapsKey,
  loadGoogleMapsScript,
  matchKnownCity,
  pointInCityBounds,
  type CityBoundsLiteral,
} from "@/lib/map";
import { formatPrice } from "@/lib/format";
import { matchScore, type SearchIndex } from "@/lib/search-index";
import { cn } from "@/lib/utils";

export type PlaceSearchResult = {
  latitude: number;
  longitude: number;
  label?: string;
  /** Detected city when scope is Pakistan-wide. */
  city?: string;
  viewport?: CityBoundsLiteral;
};

const fieldClass =
  "h-10 rounded-xl border border-[#E8E2D6]/90 bg-[#FBF9F5] shadow-[inset_0_1px_2px_rgba(15,46,29,0.045)] transition-[border-color,box-shadow,background-color] duration-200 focus-visible:border-gold focus-visible:bg-white focus-visible:ring-1 focus-visible:ring-gold/35";

const DEBOUNCE_MS = 150;
const MAX_RESULTS = 10;

function logPlaceSearch(message: string, data?: Record<string, unknown>) {
  if (process.env.NODE_ENV !== "development") return;
  console.info(`[PlaceSearch] ${message}`, data ?? "");
}

function toLatLngBounds(bounds: CityBoundsLiteral): google.maps.LatLngBounds {
  return new google.maps.LatLngBounds(
    { lat: bounds.south, lng: bounds.west },
    { lat: bounds.north, lng: bounds.east },
  );
}

function cityFromAddressComponents(
  components: google.maps.GeocoderAddressComponent[] | undefined,
  formatted?: string,
): string | null {
  if (components?.length) {
    for (const component of components) {
      const types = component.types ?? [];
      if (
        types.includes("locality") ||
        types.includes("administrative_area_level_2") ||
        types.includes("administrative_area_level_3")
      ) {
        const hit = matchKnownCity(component.long_name) ?? matchKnownCity(component.short_name);
        if (hit) return hit;
      }
    }
  }
  return matchKnownCity(formatted ?? null);
}

function fetchPlaceDetails(placeId: string): Promise<{
  lat: number;
  lng: number;
  city: string | null;
  viewport?: CityBoundsLiteral;
} | null> {
  return new Promise((resolve) => {
    const places = window.google?.maps?.places;
    if (!places?.PlacesService) {
      resolve(null);
      return;
    }
    const anchor = document.createElement("div");
    const service = new places.PlacesService(anchor);
    service.getDetails(
      {
        placeId,
        fields: ["geometry", "address_components", "formatted_address", "name"],
      },
      (place, status) => {
        if (status !== google.maps.places.PlacesServiceStatus.OK || !place?.geometry?.location) {
          resolve(null);
          return;
        }
        const loc = place.geometry.location;
        const vp = place.geometry.viewport;
        resolve({
          lat: loc.lat(),
          lng: loc.lng(),
          city: cityFromAddressComponents(place.address_components, place.formatted_address),
          viewport: vp
            ? {
                south: vp.getSouthWest().lat(),
                west: vp.getSouthWest().lng(),
                north: vp.getNorthEast().lat(),
                east: vp.getNorthEast().lng(),
              }
            : undefined,
        });
      },
    );
  });
}

type Prediction = {
  placeId?: string;
  primary: string;
  secondary: string;
  latitude?: number;
  longitude?: number;
  source: "local" | "google" | "listing" | "recent" | "popular";
  /** Listing page to open when a listing suggestion is picked. */
  path?: string;
  /** Section heading shown above the first item of each group. */
  group?: string;
};

const MAX_AREAS = 4;
const MAX_LISTINGS = 4;
const MAX_RECENT = 3;
const MAX_POPULAR = 6;
const RECENT_KEY = "bharwana_recent_searches";
/** Our listings are in Multan: Pakistan-wide Google searches lean towards it. */
const PRIMARY_CITY = "Multan";

/** One fetch per page load, shared by every search box on the page. */
let searchIndexPromise: Promise<SearchIndex> | null = null;

function loadSearchIndex(): Promise<SearchIndex> {
  searchIndexPromise ??= fetch("/api/search")
    .then((res) => (res.ok ? (res.json() as Promise<SearchIndex>) : Promise.reject(new Error(String(res.status)))))
    .catch(() => {
      searchIndexPromise = null;
      return { areas: [], listings: [], popular: [] };
    });
  return searchIndexPromise;
}

type RecentSearch = { label: string; secondary: string; latitude: number; longitude: number };

function readRecent(): RecentSearch[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as RecentSearch[];
    return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item.label === "string") : [];
  } catch {
    return [];
  }
}

/** Remembers the pick in this browser and counts it towards "Popular searches". */
function rememberSearch(item: RecentSearch) {
  try {
    const next = [item, ...readRecent().filter((r) => r.label.toLowerCase() !== item.label.toLowerCase())];
    localStorage.setItem(RECENT_KEY, JSON.stringify(next.slice(0, 5)));
  } catch {
    // Private mode / storage blocked: recent searches are a convenience only.
  }
  void fetch("/api/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(item),
    keepalive: true,
  }).catch(() => {});
}

const GROUP_ICONS: Record<Prediction["source"], typeof MapPin> = {
  local: MapPin,
  google: MapPin,
  listing: Home,
  recent: Clock,
  popular: TrendingUp,
};

/** Page-session cache keyed by `cityScope|normalizedQuery`. */
const predictionCache = new Map<string, Prediction[]>();

function normalizeQueryKey(query: string) {
  return query.trim().toLowerCase();
}

function cacheKey(cityScope: string, query: string) {
  return `${cityScope || "ALL"}|${normalizeQueryKey(query)}`;
}

/** Match start of the whole name or any word (case-insensitive). */
function matchesWordPrefix(name: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return false;
  const lower = name.toLowerCase();
  if (lower.startsWith(q)) return true;
  return lower.split(/[\s,/().\-#]+/).some((word) => word.length > 0 && word.startsWith(q));
}

function predictionDedupeKey(item: Prediction) {
  if (item.path) return `path:${item.path}`;
  if (item.placeId) return `id:${item.placeId}`;
  return `t:${item.primary.trim().toLowerCase()}|${item.secondary.trim().toLowerCase()}`;
}

function mergePredictions(local: Prediction[], google: Prediction[], limit = MAX_RESULTS): Prediction[] {
  const seen = new Set<string>();
  const out: Prediction[] = [];
  for (const item of [...local, ...google]) {
    const key = predictionDedupeKey(item);
    if (seen.has(key)) continue;
    // Also dedupe places by primary text alone when secondary differs slightly
    // (listings can share a title, so they dedupe by page only).
    const primaryKey = item.path ? key : `p:${item.primary.trim().toLowerCase()}`;
    if (item.path ? false : seen.has(primaryKey)) continue;
    seen.add(key);
    seen.add(primaryKey);
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}

function mapGoogleResults(
  results: google.maps.places.AutocompletePrediction[] | null | undefined,
  cityScope: string,
): Prediction[] {
  if (!results?.length) return [];
  const mapped = results.map((item) => ({
    placeId: item.place_id,
    primary: item.structured_formatting?.main_text || item.description,
    secondary: item.structured_formatting?.secondary_text || "",
    source: "google" as const,
    description: item.description,
  }));

  const toPrediction = (item: (typeof mapped)[number]): Prediction => ({
    placeId: item.placeId,
    primary: item.primary,
    secondary: item.secondary,
    source: item.source,
  });

  if (!cityScope || cityScope === "ALL") {
    // Pakistan-wide: places in Multan (where our listings are) come first.
    const primary = PRIMARY_CITY.toLowerCase();
    const inPrimary = (item: (typeof mapped)[number]) =>
      `${item.secondary} ${item.description}`.toLowerCase().includes(primary) ? 0 : 1;
    return [...mapped].sort((a, b) => inPrimary(a) - inPrimary(b)).map(toPrediction);
  }

  const cityLower = cityScope.toLowerCase();
  // Drop anything that does not mention the selected city (avoids e.g. DHA Lahore under Multan).
  return mapped
    .filter((item) => {
      const blob = `${item.primary} ${item.secondary} ${item.description}`.toLowerCase();
      return blob.includes(cityLower);
    })
    .map(toPrediction);
}

function getPlacePredictions(
  service: google.maps.places.AutocompleteService,
  request: google.maps.places.AutocompletionRequest,
): Promise<google.maps.places.AutocompletePrediction[]> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (items: google.maps.places.AutocompletePrediction[]) => {
      if (settled) return;
      settled = true;
      resolve(items);
    };
    const timer = window.setTimeout(() => finish([]), 8000);
    try {
      service.getPlacePredictions(request, (results, status) => {
        window.clearTimeout(timer);
        if (status === google.maps.places.PlacesServiceStatus.OK && results?.length) {
          finish(results);
        } else {
          finish([]);
        }
      });
    } catch {
      window.clearTimeout(timer);
      finish([]);
    }
  });
}

/** "30.2837, 71.5266" as copied from Google Maps → coordinates; anything else → null. */
function parseLatLng(text: string): { lat: number; lng: number } | null {
  const match = text.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  let index = lower.indexOf(needle);
  if (index < 0) {
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const wordMatch = lower.match(new RegExp(`(?:^|[\\s,/().\\-#])(${escaped})`, "i"));
    if (wordMatch?.index != null) {
      index = wordMatch.index + (wordMatch[0].length - (wordMatch[1]?.length ?? 0));
    }
  }
  if (index < 0) return <>{text}</>;
  const end = index + needle.length;
  return (
    <>
      {text.slice(0, index)}
      <strong className="font-bold underline decoration-forest/40 underline-offset-2">
        {text.slice(index, end)}
      </strong>
      {text.slice(end)}
    </>
  );
}

/**
 * Zameen-style location search: Pakistan-only, optional city scope,
 * our listing localities first, then one Google Autocomplete request.
 */
export function PlaceSearchInput({
  onPlaceSelected,
  onQueryChange,
  onCityDetected,
  cityScope = "ALL",
  placeholder = "Search by location",
  className,
  inputClassName,
  disabled = false,
  defaultValue = "",
  hideLeadingIcon = false,
  hideActions = false,
  showListings = true,
}: {
  onPlaceSelected: (result: PlaceSearchResult) => void;
  onQueryChange?: (query: string) => void;
  /** When Pakistan-wide, sync the city dropdown to the picked place's city. */
  onCityDetected?: (city: string) => void;
  /** "ALL" / empty = Pakistan-wide; otherwise hard-restrict to that city's bounds. */
  cityScope?: string;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  disabled?: boolean;
  defaultValue?: string;
  hideLeadingIcon?: boolean;
  hideActions?: boolean;
  /** False where opening a listing page would lose work, e.g. the pin map in the listing form. */
  showListings?: boolean;
}) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const debounceRef = useRef<number | null>(null);
  /** Skip autocomplete after a programmatic selection. */
  const justSelectedRef = useRef(false);
  const requestIdRef = useRef(0);
  const mapsLoadStartedRef = useRef(false);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  const router = useRouter();
  const [searchIndex, setSearchIndex] = useState<SearchIndex | null>(null);
  const scope = !cityScope || cityScope === "ALL" ? "ALL" : cityScope;

  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState<Error | null>(null);
  const [query, setQuery] = useState(defaultValue);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [open, setOpen] = useState(false);
  const [loadingPredictions, setLoadingPredictions] = useState(false);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [highlight, setHighlight] = useState(-1);
  const [emptyMessage, setEmptyMessage] = useState<string | null>(null);
  const [menuBox, setMenuBox] = useState<{ top: number; left: number; width: number } | null>(
    null,
  );

  const inScope = useCallback(
    (city: string | undefined) => scope === "ALL" || !city || city === scope,
    [scope],
  );

  /** Fetches our areas, listings and popular searches the first time the box is used. */
  const ensureSearchIndex = useCallback(() => {
    if (searchIndex) return;
    void loadSearchIndex().then((index) => {
      predictionCache.clear();
      setSearchIndex(index);
    });
  }, [searchIndex]);

  const ensureSessionToken = useCallback(() => {
    if (typeof window === "undefined" || !window.google?.maps?.places?.AutocompleteSessionToken) {
      return null;
    }
    if (!sessionTokenRef.current) {
      sessionTokenRef.current = new google.maps.places.AutocompleteSessionToken();
    }
    return sessionTokenRef.current;
  }, []);

  const refreshSessionToken = useCallback(() => {
    if (typeof window === "undefined" || !window.google?.maps?.places?.AutocompleteSessionToken) {
      sessionTokenRef.current = null;
      return;
    }
    sessionTokenRef.current = new google.maps.places.AutocompleteSessionToken();
  }, []);

  useEffect(() => {
    // After a pick/clear, consume the flag so the next keystroke can suggest again.
    if (justSelectedRef.current) {
      justSelectedRef.current = false;
      if (defaultValue !== query) setQuery(defaultValue);
      setOpen(false);
      return;
    }
    // Sync from parent/URL only when the value actually changed externally.
    // Hero mirrors typing into defaultValue — ignore the echo when it matches.
    if (defaultValue === query) return;
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    setQuery(defaultValue);
    setOpen(false);
    setPredictions([]);
    setEmptyMessage(null);
    setHighlight(-1);
    setLoadingPredictions(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync from parent defaultValue only
  }, [defaultValue]);

  /** Defer Maps JS until focus/typing — homepage LCP must not wait on Places. */
  const ensureMapsLoaded = useCallback(() => {
    if (isLoaded || loadError || !hasGoogleMapsKey()) return;
    if (mapsLoadStartedRef.current) return;
    mapsLoadStartedRef.current = true;
    void loadGoogleMapsScript()
      .then(() => {
        setIsLoaded(true);
        ensureSessionToken();
      })
      .catch((err: unknown) => {
        mapsLoadStartedRef.current = false;
        const next = err instanceof Error ? err : new Error(String(err));
        console.error("[PlaceSearchInput] Google Maps load failed:", next.message);
        setLoadError(next);
      });
  }, [ensureSessionToken, isLoaded, loadError]);

  const updateQuery = useCallback(
    (next: string) => {
      setQuery(next);
      onQueryChange?.(next);
    },
    [onQueryChange],
  );

  const positionMenu = useCallback(() => {
    const el = inputRef.current ?? rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, 240), Math.max(200, window.innerWidth - 16));
    const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8));
    setMenuBox({
      top: rect.bottom + 6,
      left,
      width,
    });
  }, []);

  /** Our cities, areas and listings matching the typed words, best matches first. */
  const buildLocalPredictions = useCallback(
    (trimmed: string): Prediction[] => {
      const cities: Prediction[] = Object.entries(CITY_COORDS)
        .filter(([name]) => inScope(name) && matchScore(name, trimmed) > 0)
        .map(([name, coords]) => ({
          primary: name,
          secondary: "Pakistan",
          latitude: coords.latitude,
          longitude: coords.longitude,
          source: "local",
          group: "Areas",
        }));
      const areas: Prediction[] = (searchIndex?.areas ?? [])
        .filter((area) => inScope(area.city))
        .map((area) => ({ area, score: matchScore(area.label, trimmed) }))
        .filter((row) => row.score > 0)
        .sort((a, b) => b.score - a.score || b.area.count - a.area.count)
        .slice(0, MAX_AREAS)
        .map(({ area }) => ({
          primary: area.label,
          secondary: `${area.count} ${area.count === 1 ? "listing" : "listings"}`,
          latitude: area.latitude,
          longitude: area.longitude,
          source: "local",
          group: "Areas",
        }));
      const listings: Prediction[] = (showListings ? (searchIndex?.listings ?? []) : [])
        .filter((listing) => inScope(listing.city))
        .map((listing) => ({ listing, score: matchScore(`${listing.title} ${listing.area}`, trimmed) }))
        .filter((row) => row.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_LISTINGS)
        .map(({ listing }) => ({
          primary: listing.title,
          secondary: `${formatPrice(listing.price)}${listing.purpose === "RENT" ? "/month" : ""}`,
          latitude: listing.latitude,
          longitude: listing.longitude,
          path: listing.path,
          source: "listing",
          group: "Our listings",
        }));
      return mergePredictions([...cities, ...areas], listings, MAX_RESULTS);
    },
    [inScope, searchIndex, showListings],
  );

  /** Shown when the box is focused and empty: this browser's recent picks, then popular places. */
  const buildFocusSuggestions = useCallback((): Prediction[] => {
    const recent: Prediction[] = readRecent()
      .filter((item) => scope === "ALL" || pointInCityBounds(item.latitude, item.longitude, scope))
      .slice(0, MAX_RECENT)
      .map((item) => ({
        primary: item.label,
        secondary: item.secondary,
        latitude: item.latitude,
        longitude: item.longitude,
        source: "recent",
        group: "Recent searches",
      }));
    const tracked: Prediction[] = (searchIndex?.popular ?? [])
      .filter((item) => scope === "ALL" || pointInCityBounds(item.latitude, item.longitude, scope))
      .map((item) => ({
        primary: item.label,
        secondary: item.secondary,
        latitude: item.latitude,
        longitude: item.longitude,
        source: "popular",
        group: "Popular searches",
      }));
    // Until enough searches are counted, fill with the areas that have the most listings.
    const busiestAreas: Prediction[] = (searchIndex?.areas ?? [])
      .filter((area) => inScope(area.city))
      .map((area) => ({
        primary: area.label,
        secondary: `${area.count} ${area.count === 1 ? "listing" : "listings"}`,
        latitude: area.latitude,
        longitude: area.longitude,
        source: "popular",
        group: "Popular searches",
      }));
    const popular = mergePredictions(tracked, busiestAreas, MAX_POPULAR).filter(
      (item) => !recent.some((r) => r.primary.toLowerCase() === item.primary.toLowerCase()),
    );
    return [...recent, ...popular];
  }, [inScope, scope, searchIndex]);

  const showFocusSuggestions = useCallback(() => {
    if (query.trim()) return;
    const items = buildFocusSuggestions();
    setPredictions(items);
    setHighlight(-1);
    setEmptyMessage(null);
    if (items.length) {
      positionMenu();
      setOpen(true);
    }
  }, [buildFocusSuggestions, positionMenu, query]);

  const fetchPredictions = useCallback(
    async (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) {
        setPredictions([]);
        setOpen(false);
        setLoadingPredictions(false);
        setEmptyMessage(null);
        return;
      }
      if (parseLatLng(trimmed)) {
        setPredictions([]);
        setLoadingPredictions(false);
        setHighlight(-1);
        setEmptyMessage("Press Enter to place the pin at these coordinates");
        positionMenu();
        setOpen(true);
        return;
      }

      const key = cacheKey(scope, trimmed);
      const cached = predictionCache.get(key);
      if (cached) {
        setLoadingPredictions(false);
        setPredictions(cached);
        setHighlight(-1);
        setEmptyMessage(cached.length ? null : "No locations found");
        positionMenu();
        setOpen(true);
        return;
      }

      const locals = buildLocalPredictions(trimmed);
      if (locals.length) {
        setPredictions(locals);
        setHighlight(-1);
        setEmptyMessage(null);
        positionMenu();
        setOpen(true);
      } else {
        setPredictions([]);
        setEmptyMessage(null);
        positionMenu();
        setOpen(true);
      }

      const places = window.google?.maps?.places;
      if (!places?.AutocompleteService) {
        setLoadingPredictions(false);
        predictionCache.set(key, locals);
        if (!locals.length) setEmptyMessage("No locations found");
        return;
      }

      const requestId = ++requestIdRef.current;
      setLoadingPredictions(true);

      const service = new places.AutocompleteService();
      const token = ensureSessionToken() ?? undefined;
      const request: google.maps.places.AutocompletionRequest = {
        input: trimmed,
        componentRestrictions: { country: "pk" },
        sessionToken: token,
      };

      const scopeBounds = scope !== "ALL" ? cityBoundsLiteral(scope) : null;
      if (scopeBounds) {
        // Hard rectangle — not soft radius bias (prevents DHA Sector M → Lahore).
        request.locationRestriction = scopeBounds;
      } else {
        // Pakistan-wide: prefer Multan, where our listings are, without hiding other cities.
        request.locationBias = cityBoundsLiteral(PRIMARY_CITY) ?? undefined;
      }

      logPlaceSearch("autocomplete.request", {
        input: trimmed,
        scope,
        locationRestriction: scopeBounds,
      });

      try {
        const rawResults = await getPlacePredictions(service, request);
        if (requestId !== requestIdRef.current) return;

        const googleMapped = mapGoogleResults(rawResults, scope).map((item) => ({
          ...item,
          group: "Places",
        }));
        const merged = mergePredictions(locals, googleMapped, MAX_RESULTS);
        logPlaceSearch("autocomplete.response", {
          raw: rawResults.length,
          kept: googleMapped.length,
          merged: merged.length,
        });
        predictionCache.set(key, merged);
        setPredictions(merged);
        setHighlight(-1);
        setEmptyMessage(merged.length ? null : "No locations found");
        positionMenu();
        setOpen(true);
      } catch {
        if (requestId !== requestIdRef.current) return;
        predictionCache.set(key, locals);
        setPredictions(locals);
        setEmptyMessage(locals.length ? null : "No locations found");
        positionMenu();
        setOpen(true);
      } finally {
        if (requestId === requestIdRef.current) {
          setLoadingPredictions(false);
        }
      }
    },
    [buildLocalPredictions, ensureSessionToken, positionMenu, scope],
  );

  /** Debounced fetch — call only from onChange (typing), never from focus or defaultValue sync. */
  const schedulePredictions = useCallback(
    (raw: string) => {
      ensureMapsLoaded();
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      const trimmed = raw.trim();
      if (!trimmed) {
        setLoadingPredictions(false);
        const items = buildFocusSuggestions();
        setPredictions(items);
        setEmptyMessage(null);
        setOpen(items.length > 0);
        return;
      }
      debounceRef.current = window.setTimeout(() => {
        void fetchPredictions(raw);
      }, DEBOUNCE_MS);
    },
    [buildFocusSuggestions, ensureMapsLoaded, fetchPredictions],
  );

  // City scope change: clear cached suggestions (do not auto-open).
  useEffect(() => {
    predictionCache.clear();
    setPredictions([]);
    setEmptyMessage(null);
    setHighlight(-1);
    setOpen(false);
    setLoadingPredictions(false);
  }, [scope]);

  // Index arrived while the box is in use: refresh the menu with our areas and listings.
  useEffect(() => {
    if (!searchIndex || justSelectedRef.current) return;
    // Still focused: the first click usually lands before the index has loaded.
    if (document.activeElement !== inputRef.current) return;
    if (query.trim()) void fetchPredictions(query);
    else showFocusSuggestions();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the index loads
  }, [searchIndex]);

  // After deferred Maps load, refresh Google suggestions for the current query.
  useEffect(() => {
    if (!isLoaded) return;
    const trimmed = query.trim();
    if (!trimmed || justSelectedRef.current) return;
    void fetchPredictions(query);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when Maps becomes ready
  }, [isLoaded]);

  useEffect(() => {
    if (!open) return;
    function onScrollOrResize() {
      positionMenu();
    }
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      const menu = document.getElementById(listId);
      if (menu?.contains(target)) return;
      setOpen(false);
    }
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [open, positionMenu, listId]);

  useEffect(() => {
    if (highlight < 0) return;
    itemRefs.current[highlight]?.scrollIntoView({ block: "nearest" });
  }, [highlight]);

  const closeMenu = useCallback(() => {
    setOpen(false);
    setPredictions([]);
    setEmptyMessage(null);
    setHighlight(-1);
    setLoadingPredictions(false);
  }, []);

  const emitPlace = useCallback(
    (result: PlaceSearchResult) => {
      if (scope !== "ALL" && !pointInCityBounds(result.latitude, result.longitude, scope)) {
        setError(`No match for that address in ${scope}`);
        logPlaceSearch("reject.out_of_scope", {
          scope,
          lat: result.latitude,
          lng: result.longitude,
        });
        return false;
      }
      if (result.city && scope === "ALL") {
        onCityDetected?.(result.city);
      } else if (result.city && scope !== "ALL" && result.city !== scope) {
        // Scoped search must not switch cities silently.
        setError(`No match for that address in ${scope}`);
        return false;
      }
      setError(null);
      onPlaceSelected(result);
      return true;
    },
    [onCityDetected, onPlaceSelected, scope],
  );

  const selectPrediction = useCallback(
    async (prediction: Prediction) => {
      // Visible text stays exactly as picked — resolve geometry by place_id only.
      justSelectedRef.current = true;
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      requestIdRef.current += 1;
      closeMenu();
      setError(null);
      if (prediction.path) {
        router.push(prediction.path);
        return;
      }
      setQuery(prediction.primary);
      onQueryChange?.(prediction.primary);
      refreshSessionToken();

      if (
        prediction.latitude != null &&
        prediction.longitude != null &&
        Number.isFinite(prediction.latitude) &&
        Number.isFinite(prediction.longitude)
      ) {
        const city =
          matchKnownCity(prediction.secondary) ??
          (scope !== "ALL" ? scope : matchKnownCity(prediction.primary));
        logPlaceSearch("select.local", {
          label: prediction.primary,
          lat: prediction.latitude,
          lng: prediction.longitude,
          city,
        });
        if (emitPlace({
          latitude: prediction.latitude,
          longitude: prediction.longitude,
          label: prediction.primary,
          city: city ?? undefined,
        })) {
          rememberSearch({
            label: prediction.primary,
            secondary: prediction.source === "local" || prediction.source === "popular" ? city ?? "" : prediction.secondary,
            latitude: prediction.latitude,
            longitude: prediction.longitude,
          });
        }
        return;
      }

      if (!prediction.placeId) {
        setError(`No results found for “${prediction.primary}”.`);
        return;
      }

      setPending(true);
      try {
        const details = await fetchPlaceDetails(prediction.placeId);
        logPlaceSearch("select.place_id", {
          placeId: prediction.placeId,
          label: prediction.primary,
          details,
          scope,
        });
        if (!details) {
          setError(`No results found for “${prediction.primary}”.`);
          return;
        }
        if (emitPlace({
          latitude: details.lat,
          longitude: details.lng,
          label: prediction.primary,
          city: details.city ?? undefined,
          viewport: details.viewport,
        })) {
          rememberSearch({
            label: prediction.primary,
            secondary: details.city ?? prediction.secondary,
            latitude: details.lat,
            longitude: details.lng,
          });
        }
      } catch {
        setError(`No results found for “${prediction.primary}”.`);
      } finally {
        setPending(false);
      }
    },
    [closeMenu, emitPlace, onQueryChange, refreshSessionToken, router, scope],
  );

  const geocodeScoped = useCallback(
    async (address: string, useCityBounds: boolean) => {
      const geocoder = new google.maps.Geocoder();
      const request: google.maps.GeocoderRequest = {
        address,
        region: "pk",
        componentRestrictions: { country: "PK" },
      };
      const scopeBounds = useCityBounds
        ? cityBoundsLiteral(scope !== "ALL" ? scope : PRIMARY_CITY)
        : null;
      if (scopeBounds) {
        // A preference, not a limit: Pakistan-wide searches lean towards Multan.
        request.bounds = toLatLngBounds(scopeBounds);
      }
      logPlaceSearch("geocode.request", { address, scope, bounds: scopeBounds });
      const response = await geocoder.geocode(request);
      const first = response.results?.[0];
      const loc = first?.geometry?.location;
      if (!loc || !first) return null;
      const vp = first.geometry.viewport;
      return {
        lat: loc.lat(),
        lng: loc.lng(),
        city: cityFromAddressComponents(first.address_components, first.formatted_address),
        viewport: vp
          ? {
              south: vp.getSouthWest().lat(),
              west: vp.getSouthWest().lng(),
              north: vp.getNorthEast().lat(),
              east: vp.getNorthEast().lng(),
            }
          : undefined,
      };
    },
    [scope],
  );

  const applyPlainText = useCallback(
    async (raw: string) => {
      const trimmed = raw.trim();
      justSelectedRef.current = true;
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      closeMenu();
      if (!trimmed) return;

      // Keep typed text visible; do not rewrite the input from Geocoder labels.
      setQuery(trimmed);
      onQueryChange?.(trimmed);

      if (!window.google?.maps?.Geocoder) {
        return;
      }
      setPending(true);
      setError(null);
      try {
        let hit = await geocodeScoped(trimmed, true);
        if (hit && scope !== "ALL" && !pointInCityBounds(hit.lat, hit.lng, scope)) {
          hit = null;
        }
        if (!hit && scope !== "ALL") {
          const retryAddress = formatScopedAddress(trimmed, scope);
          hit = await geocodeScoped(retryAddress, true);
          if (hit && !pointInCityBounds(hit.lat, hit.lng, scope)) {
            hit = null;
          }
        }
        if (!hit) {
          if (scope !== "ALL") {
            setError(`No match for that address in ${scope}`);
          } else {
            setError(`No results found for “${trimmed}”.`);
          }
          logPlaceSearch("geocode.miss", { trimmed, scope });
          return;
        }
        logPlaceSearch("geocode.hit", { trimmed, scope, hit });
        if (emitPlace({
          latitude: hit.lat,
          longitude: hit.lng,
          label: trimmed,
          city: hit.city ?? undefined,
          viewport: hit.viewport,
        })) {
          rememberSearch({ label: trimmed, secondary: hit.city ?? "", latitude: hit.lat, longitude: hit.lng });
        }
      } catch {
        if (scope !== "ALL") {
          setError(`No match for that address in ${scope}`);
        }
      } finally {
        setPending(false);
      }
    },
    [closeMenu, emitPlace, geocodeScoped, onQueryChange, scope],
  );

  function onEnterOrSearch() {
    ensureMapsLoaded();
    // Pasted coordinates place the pin exactly, with no geocoding.
    const coords = parseLatLng(query);
    if (coords) {
      justSelectedRef.current = true;
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      closeMenu();
      emitPlace({ latitude: coords.lat, longitude: coords.lng, label: query.trim() });
      return;
    }
    if (highlight >= 0 && predictions[highlight]) {
      void selectPrediction(predictions[highlight]!);
      return;
    }
    // No suggestion chosen: one of our own areas that matches wins over a Google guess
    // ("Sector M" → DHA Multan Sector M, not a Sector M in another city).
    const ownArea = query.trim()
      ? buildLocalPredictions(query.trim()).find((item) => item.source === "local")
      : undefined;
    if (ownArea) {
      void selectPrediction(ownArea);
      return;
    }
    void applyPlainText(query);
  }

  function clearQuery() {
    justSelectedRef.current = true;
    updateQuery("");
    setError(null);
    closeMenu();
    refreshSessionToken();
  }

  const placesReady =
    isLoaded && typeof window !== "undefined" && Boolean(window.google?.maps?.places);
  const showMenu =
    open &&
    menuBox &&
    (predictions.length > 0 || loadingPredictions || Boolean(emptyMessage));

  return (
    <div ref={rootRef} className={cn("relative space-y-1.5", className)}>
      <div className="relative">
        {hideLeadingIcon ? null : (
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-forest/40"
            strokeWidth={1.5}
          />
        )}
        <Input
          ref={inputRef}
          value={query}
          disabled={disabled || pending}
          placeholder={
            loadError
              ? "Location search unavailable"
              : !placesReady && !hasGoogleMapsKey()
                ? "Location search unavailable"
                : placeholder
          }
          autoComplete="off"
          role="combobox"
          aria-expanded={showMenu ? "true" : "false"}
          aria-controls={listId}
          aria-autocomplete="list"
          onFocus={() => {
            ensureMapsLoaded();
            ensureSearchIndex();
            showFocusSuggestions();
          }}
          onClick={() => {
            if (!open) showFocusSuggestions();
          }}
          onChange={(event) => {
            justSelectedRef.current = false;
            const next = event.target.value;
            updateQuery(next);
            schedulePredictions(next);
            if (error) setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              if (!predictions.length) return;
              setOpen(true);
              setHighlight((index) => (index + 1) % predictions.length);
              return;
            }
            if (event.key === "ArrowUp") {
              event.preventDefault();
              if (!predictions.length) return;
              setOpen(true);
              setHighlight((index) => (index <= 0 ? predictions.length - 1 : index - 1));
              return;
            }
            if (event.key === "Escape") {
              setOpen(false);
              return;
            }
            if (event.key !== "Enter") return;
            event.preventDefault();
            onEnterOrSearch();
          }}
          className={cn(
            fieldClass,
            hideLeadingIcon ? "pl-3" : "pl-9",
            hideActions ? "pr-3" : "pr-16",
            inputClassName,
          )}
        />
        {hideActions ? null : (
          <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
            {query.trim() ? (
              <button
                type="button"
                aria-label="Clear search"
                disabled={disabled || pending}
                onClick={clearQuery}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-forest/45 transition hover:bg-forest/5 hover:text-forest disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Search place"
              disabled={disabled || pending}
              onClick={() => onEnterOrSearch()}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-forest/50 transition hover:bg-forest/5 hover:text-forest disabled:opacity-50"
            >
              {pending || loadingPredictions ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Search className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
            </button>
          </div>
        )}
      </div>

      {showMenu && typeof document !== "undefined"
        ? createPortal(
            <ul
              id={listId}
              role="listbox"
              className="fixed z-[10050] max-h-[360px] overflow-y-auto overscroll-contain rounded-xl border border-forest/15 bg-ivory py-1 shadow-[0_16px_40px_-18px_rgba(15,46,29,0.4)] [scrollbar-color:#0f2e1d_#f4f2ed] [scrollbar-width:thin]"
              style={{
                top: menuBox.top,
                left: menuBox.left,
                width: menuBox.width,
              }}
            >
              {loadingPredictions && predictions.length === 0 ? (
                <li className="px-3 py-2.5 text-sm text-muted-foreground">Searching…</li>
              ) : null}
              {predictions.map((item, index) => {
                const Icon = GROUP_ICONS[item.source];
                const heading =
                  item.group && item.group !== predictions[index - 1]?.group ? item.group : null;
                return (
                  <li
                    key={item.path ?? item.placeId ?? `${item.source}-${item.primary}-${item.secondary}-${index}`}
                    role="option"
                    aria-selected={highlight === index}
                  >
                    {heading ? (
                      <p className="px-3 pb-1 pt-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                        {heading}
                      </p>
                    ) : null}
                    <button
                      type="button"
                      ref={(el) => {
                        itemRefs.current[index] = el;
                      }}
                      className={cn(
                        "flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors",
                        highlight === index ? "bg-gold/15" : "hover:bg-forest/[0.05]",
                      )}
                      onMouseEnter={() => setHighlight(index)}
                      onMouseDown={(event) => {
                        event.preventDefault();
                      }}
                      onClick={() => void selectPrediction(item)}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-forest/40" strokeWidth={1.5} />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-forest">
                        <HighlightMatch text={item.primary} query={query} />
                      </span>
                      {item.secondary ? (
                        <span className="max-w-[40%] shrink-0 truncate text-right text-xs text-muted-foreground">
                          {item.secondary}
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
              {!loadingPredictions && emptyMessage ? (
                <li className="px-3 py-2.5 text-sm text-muted-foreground">{emptyMessage}</li>
              ) : null}
            </ul>,
            document.body,
          )
        : null}

      {loadError ? (
        <p className="text-sm text-destructive" role="alert">
          Could not load Google Places. Listing locations still work. {loadError.message}
        </p>
      ) : error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
