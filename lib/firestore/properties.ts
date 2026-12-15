import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { getDb, getFirebaseAuth, getFirebaseStorage, isFirebaseConfigured } from "@/lib/firebase/client";
import { FIRESTORE_WRITE_TIMEOUT_MS, PHOTO_UPLOAD_TIMEOUT_MS } from "@/lib/firestore/errors";
import { normalizeFeatureTags, normalizeHighlightKeys } from "@/lib/property-features";
import { isPersistedPropertyImageUrl } from "@/lib/property-images";
import type { Property, PropertyHighlightKey, PropertyStatusHistoryEntry } from "@/lib/types";
import { isYouTubeVideoId } from "@/lib/youtube";
import {
  compressListingImage,
  LISTING_IMAGE_MAX_MB,
  MAX_PROPERTY_PHOTOS,
} from "@/lib/compress-listing-image";
import { delay, withTimeout } from "@/lib/utils";

const COLLECTION = "properties";

/** Statuses shown on public marketplace surfaces (Properties, Map). Sold ones carry a Sold tag. */
export const PUBLIC_MARKETPLACE_STATUSES = ["PUBLISHED", "RESERVED", "SOLD"] as const;

/**
 * Cap public inventory payload (BED-PERF-01).
 * Listing UI paginates client-side; map/saved use the same capped set.
 */
export const PUBLIC_PROPERTIES_LIMIT = 250;

/**
 * Three subscription helpers on purpose (wired from MockStoreProvider):
 * - subscribeAllProperties — admin panels need drafts / pending / rejected / sold
 * - subscribePublicProperties — marketplace visitors must not download every status
 * - subscribeOwnerProperties — seller desks need their non-public listings too
 * Do not collapse these into one full-collection listener for everyone.
 */

const MAX_UPLOAD_BYTES = 9 * 1024 * 1024;
/** Soft target from form compress; allow slight overshoot so submit does not re-encode. */
const ALREADY_COMPRESSED_BYTES = Math.ceil(LISTING_IMAGE_MAX_MB * 1.25 * 1024 * 1024);
/** Parallel Storage uploads — 3 balances speed vs phone memory (serial was too slow). */
const PHOTO_UPLOAD_CONCURRENCY = 3;
/** getDownloadURL can stall on slow links while other photos upload — give it room and retry. */
const PHOTO_URL_TIMEOUT_MS = 30_000;
const PHOTO_URL_ATTEMPTS = 3;

/**
 * Shrink listing photos before Storage upload.
 * Skips a second pass when the form already compressed to WebP under the soft size target.
 */
async function compressImageBlob(blob: Blob): Promise<Blob> {
  if (blob.type === "image/webp" && blob.size > 0 && blob.size <= ALREADY_COMPRESSED_BYTES) {
    return blob;
  }
  try {
    const file = await compressListingImage(blob);
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new Error("Photo is still too large after compression. Try a smaller JPG, PNG, or WebP.");
    }
    return file;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Photo")) throw error;
    if (blob.type === "image/webp" && blob.size <= MAX_UPLOAD_BYTES) return blob;
    throw new Error("Could not process photo. On iPhone, choose “Most Compatible” or use JPG/PNG/WebP.");
  }
}

/** Firestore FieldValue sentinels (serverTimestamp, deleteField, …) must pass through. */
function isFieldValueSentinel(value: unknown): boolean {
  return Boolean(value && typeof value === "object" && "_methodName" in value);
}

function isStoredImageUrl(url: string) {
  return isPersistedPropertyImageUrl(url);
}

function isRemoteImageUrl(url: string) {
  return isPersistedPropertyImageUrl(url);
}

/**
 * Explicit allow-list - never spread the Property object into Firestore.
 * Omits `id` (doc path is source of truth) and strips nested undefined.
 */
function toFirestorePayload(property: Property): Record<string, unknown> {
  const images = (property.images ?? [])
    .filter((url): url is string => typeof url === "string" && isStoredImageUrl(url))
    .slice(0, MAX_PROPERTY_PHOTOS);

  const payload: Record<string, unknown> = {
    title: String(property.title ?? "").trim(),
    description: String(property.description ?? "").trim(),
    listingType: property.listingType,
    status: property.status,
    price: Number(property.price),
    areaSqft: Number(property.areaSqft),
    bedrooms: Number(property.bedrooms),
    bathrooms: Number(property.bathrooms),
    address: String(property.address ?? "").trim(),
    city: String(property.city ?? "").trim(),
    latitude: Number(property.latitude),
    longitude: Number(property.longitude),
    images,
  };

  if (property.areaUnit) {
    payload.areaUnit = property.areaUnit;
  }
  if (property.areaValue != null && Number.isFinite(Number(property.areaValue))) {
    payload.areaValue = Number(property.areaValue);
  }

  for (const key of ["price", "areaSqft", "bedrooms", "bathrooms", "latitude", "longitude"] as const) {
    if (!Number.isFinite(payload[key] as number)) {
      throw new Error(`Invalid numeric field "${key}" - check the listing form values.`);
    }
  }

  if (property.purpose === "RENT") payload.purpose = "RENT";
  else payload.purpose = "SALE";
  if (property.category) payload.category = property.category;
  if (property.subtype?.trim()) payload.subtype = property.subtype.trim();
  if (property.ownerUserId) payload.ownerUserId = property.ownerUserId;
  if (property.developerId) payload.developerId = property.developerId;
  if (property.contactPhone?.trim()) payload.contactPhone = property.contactPhone.trim();
  if (isYouTubeVideoId(property.youtubeVideoId)) {
    payload.youtubeVideoId = property.youtubeVideoId;
  }
  const highlights = normalizeHighlightKeys(property.highlightSpecs, property.category);
  payload.highlightSpecs = highlights;
  const tags = normalizeFeatureTags(property.featureTags);
  // Write [] instead of deleteField() so create setDoc (no merge) never rejects.
  payload.featureTags = tags;
  if (property.statusUpdatedAt) payload.statusUpdatedAt = property.statusUpdatedAt;
  if (property.rejectionReason?.trim()) payload.rejectionReason = property.rejectionReason.trim();
  if (property.statusHistory?.length) {
    payload.statusHistory = property.statusHistory.map((entry) => {
      const item: Record<string, unknown> = {
        status: entry.status,
        at: entry.at,
      };
      if (entry.reason) item.reason = entry.reason;
      if (entry.by) item.by = entry.by;
      return item;
    });
  }

  return payload;
}

/** Upload data:/blob: images (or raw File/Blob) to Storage so Firestore only stores URLs. */
async function resolvePropertyImages(
  propertyId: string,
  images: string[],
  imageFiles?: (File | Blob | null | undefined)[],
  onProgress?: (current: number, total: number) => void,
): Promise<string[]> {
  if (images.length > MAX_PROPERTY_PHOTOS) {
    throw new Error(`A listing can have at most ${MAX_PROPERTY_PHOTOS} photos.`);
  }

  const needsUpload = images.some((image, index) => {
    if (imageFiles?.[index]) return true;
    return !isRemoteImageUrl(image);
  });
  if (!needsUpload) return images.filter((url) => isStoredImageUrl(url));

  const storageOrNull = getFirebaseStorage();
  if (!storageOrNull || !isFirebaseConfigured()) {
    throw new Error("Firebase Storage is not configured for photo uploads");
  }
  const storage = storageOrNull;

  const auth = getFirebaseAuth();
  const currentUser = auth?.currentUser;
  if (!currentUser?.uid) {
    throw new Error("Sign in required to upload listing photos");
  }
  // Refresh token so mobile Safari / long form sessions still pass Storage rules.
  await currentUser.getIdToken(true).catch(() => undefined);
  const uid = currentUser.uid;

  const total = images.length;
  const urls: string[] = new Array(total);
  let finished = 0;

  async function uploadOne(index: number): Promise<void> {
    const image = images[index];
    if (isRemoteImageUrl(image) && !imageFiles?.[index]) {
      urls[index] = image;
      finished += 1;
      onProgress?.(finished, total);
      return;
    }
    if (/^https?:\/\//i.test(image) && !imageFiles?.[index]) {
      throw new Error(
        `Photo ${index + 1} is not from Bharwana Storage. Remove it and upload a real photo.`,
      );
    }

    let raw: Blob;
    const direct = imageFiles?.[index];
    if (direct) {
      raw = direct;
    } else if (image.startsWith("blob:") || image.startsWith("data:")) {
      const response = await fetch(image);
      if (!response.ok) throw new Error(`Could not read listing photo ${index + 1} for upload`);
      raw = await response.blob();
    } else {
      throw new Error(`Photo ${index + 1} is missing. Remove it and upload again.`);
    }

    if (!raw.size) {
      throw new Error(`Photo ${index + 1} is empty. Remove it and upload again.`);
    }

    let blob: Blob;
    try {
      blob = await compressImageBlob(raw);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Try a JPG or PNG.";
      throw new Error(`Photo ${index + 1}: ${detail}`);
    }
    if (!blob.size) {
      throw new Error(`Photo ${index + 1} could not be processed. Try a JPG or PNG.`);
    }

    // Unique name per upload so browsers can cache each photo URL forever without going stale on edit.
    const storageRef = ref(storage, `listings/${uid}/${propertyId}/${index}-${Date.now()}.webp`);

    try {
      await withTimeout(
        uploadBytes(storageRef, blob, {
          contentType: "image/webp",
          cacheControl: "public, max-age=31536000, immutable",
        }),
        PHOTO_UPLOAD_TIMEOUT_MS,
        `Photo ${index + 1} upload`,
      );
    } catch (error) {
      console.error(`[resolvePropertyImages] upload failed for photo ${index + 1}`, error);
      throw error;
    }

    // Bytes are already stored here; on a weak connection the link lookup can stall,
    // so retry it instead of failing the whole listing.
    let downloadUrl = "";
    for (let attempt = 1; ; attempt += 1) {
      try {
        downloadUrl = await withTimeout(
          getDownloadURL(storageRef),
          PHOTO_URL_TIMEOUT_MS,
          `Photo ${index + 1} URL`,
        );
        break;
      } catch (error) {
        if (attempt >= PHOTO_URL_ATTEMPTS) throw error;
        console.warn(`[resolvePropertyImages] URL retry ${attempt} for photo ${index + 1}`, error);
        await delay(1_000 * attempt);
      }
    }
    if (!isStoredImageUrl(downloadUrl)) {
      throw new Error(`Photo ${index + 1} upload returned an invalid URL`);
    }
    urls[index] = downloadUrl;
    finished += 1;
    onProgress?.(finished, total);
  }

  // Bounded concurrency — faster than serial, safer than uploading all at once on phones.
  let nextIndex = 0;
  async function worker() {
    while (nextIndex < total) {
      const index = nextIndex;
      nextIndex += 1;
      await uploadOne(index);
    }
  }
  const workers = Math.min(PHOTO_UPLOAD_CONCURRENCY, total);
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return urls;
}

function createdAtIso(value: unknown): string {
  if (typeof value === "string" && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  if (value && typeof value === "object" && "toDate" in value) {
    try {
      return (value as { toDate: () => Date }).toDate().toISOString();
    } catch {
      // fall through
    }
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
}

function mapProperty(id: string, data: Record<string, unknown>): Property {
  const category = data.category ? (data.category as Property["category"]) : undefined;
  const rawHighlights = Array.isArray(data.highlightSpecs)
    ? (data.highlightSpecs as PropertyHighlightKey[])
    : undefined;
  const rawTags = Array.isArray(data.featureTags) ? (data.featureTags as string[]) : undefined;
  const images = Array.isArray(data.images)
    ? (data.images as string[]).filter((url) => typeof url === "string" && isPersistedPropertyImageUrl(url))
    : [];

  return {
    id,
    title: String(data.title ?? ""),
    description: String(data.description ?? ""),
    listingType: (data.listingType as Property["listingType"]) ?? "DIRECT_OWNER",
    purpose: data.purpose === "RENT" ? "RENT" : "SALE",
    category,
    subtype: data.subtype ? String(data.subtype) : undefined,
    status: (data.status as Property["status"]) ?? "PUBLISHED",
    price: Number(data.price ?? 0),
    areaSqft: Number(data.areaSqft ?? 0),
    areaValue:
      data.areaValue != null && Number.isFinite(Number(data.areaValue))
        ? Number(data.areaValue)
        : undefined,
    areaUnit: (() => {
      const raw = data.areaUnit;
      if (raw === "sqft" || raw === "marla" || raw === "kanal" || raw === "sq_yard" || raw === "acre") {
        return raw;
      }
      return undefined;
    })(),
    bedrooms: Number(data.bedrooms ?? 0),
    bathrooms: Number(data.bathrooms ?? 0),
    address: String(data.address ?? ""),
    city: String(data.city ?? ""),
    latitude: Number(data.latitude ?? 0),
    longitude: Number(data.longitude ?? 0),
    images,
    coverThumb: typeof data.coverThumb === "string" && isPersistedPropertyImageUrl(data.coverThumb) ? data.coverThumb : undefined,
    coverThumbSource: typeof data.coverThumbSource === "string" ? data.coverThumbSource : undefined,
    highlightSpecs: normalizeHighlightKeys(rawHighlights, category),
    featureTags: normalizeFeatureTags(rawTags),
    ownerUserId: data.ownerUserId ? String(data.ownerUserId) : undefined,
    developerId: data.developerId ? String(data.developerId) : undefined,
    contactPhone: data.contactPhone ? String(data.contactPhone) : undefined,
    youtubeVideoId: isYouTubeVideoId(data.youtubeVideoId) ? data.youtubeVideoId : undefined,
    createdAt: createdAtIso(data.createdAt),
    rejectionReason: data.rejectionReason ? String(data.rejectionReason) : undefined,
    statusUpdatedAt: data.statusUpdatedAt ? createdAtIso(data.statusUpdatedAt) : undefined,
    statusHistory: Array.isArray(data.statusHistory)
      ? (data.statusHistory as PropertyStatusHistoryEntry[])
          .map((entry) => {
            const mapped: PropertyStatusHistoryEntry = {
              status: entry.status,
              at: createdAtIso(entry.at),
            };
            if (entry.reason) mapped.reason = String(entry.reason);
            if (entry.by) mapped.by = String(entry.by);
            return mapped;
          })
      : undefined,
  };
}

/** Full inventory — admin panels that need every status. */
export function subscribeAllProperties(
  onData: (properties: Property[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe | null {
  const db = getDb();
  if (!db) return null;

  return onSnapshot(
    collection(db, COLLECTION),
    (snap) => {
      onData(snap.docs.map((item) => mapProperty(item.id, item.data())));
    },
    (error) => onError?.(error),
  );
}

/** Public marketplace: PUBLISHED, RESERVED and SOLD, capped for payload size. */
export function subscribePublicProperties(
  onData: (properties: Property[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe | null {
  const db = getDb();
  if (!db) return null;

  const q = query(
    collection(db, COLLECTION),
    where("status", "in", [...PUBLIC_MARKETPLACE_STATUSES]),
    limit(PUBLIC_PROPERTIES_LIMIT),
  );

  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((item) => mapProperty(item.id, item.data())));
    },
    (error) => onError?.(error),
  );
}

/** Seller dashboard: all statuses for a given owner. */
export function subscribeOwnerProperties(
  ownerUserId: string,
  onData: (properties: Property[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe | null {
  const db = getDb();
  if (!db || !ownerUserId) return null;

  const q = query(collection(db, COLLECTION), where("ownerUserId", "==", ownerUserId));

  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((item) => mapProperty(item.id, item.data())));
    },
    (error) => onError?.(error),
  );
}

/** @deprecated Prefer subscribePublicProperties / subscribeAllProperties / subscribeOwnerProperties */
export function subscribeProperties(
  onData: (properties: Property[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe | null {
  return subscribeAllProperties(onData, onError);
}

export async function getPropertyDoc(id: string): Promise<Property | null> {
  const db = getDb();
  if (!db) return null;
  const snap = await getDoc(doc(db, COLLECTION, id));
  if (!snap.exists()) return null;
  return mapProperty(snap.id, snap.data() as Record<string, unknown>);
}

/** Replace inventory in Firestore. When force=true, deletes existing docs first. */
export async function seedProperties(properties: Property[], force = false): Promise<number> {
  const db = getDb();
  if (!db) throw new Error("Firebase is not configured");

  const existing = await getDocs(collection(db, COLLECTION));
  if (!existing.empty && !force) return 0;

  if (!existing.empty && force) {
    const chunkSize = 400;
    const docs = existing.docs;
    for (let i = 0; i < docs.length; i += chunkSize) {
      const chunk = docs.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      chunk.forEach((item) => batch.delete(item.ref));
      await batch.commit();
    }
  }

  const chunkSize = 400;
  for (let i = 0; i < properties.length; i += chunkSize) {
    const chunk = properties.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    chunk.forEach((property) => {
      batch.set(doc(db, COLLECTION, property.id), toFirestorePayload(property));
    });
    await batch.commit();
  }
  return properties.length;
}

export type UpsertPropertyOptions = {
  /** Parallel to `property.images` - prefer uploading these Files over fetch(blob:). */
  imageFiles?: (File | Blob | null | undefined)[];
  /** Called as each photo upload starts (1-based index). */
  onPhotoProgress?: (current: number, total: number) => void;
  /**
   * Admin panel: after Storage uploads, persist via Admin SDK API so
   * on-behalf ownerUserId writes never hit client security-rule gaps.
   */
  adminWrite?: {
    getIdToken: () => Promise<string | null>;
  };
};

/** Fire-and-forget: server watermarks new photos and (re)builds the small card cover. */
function requestPhotoProcessing(id: string) {
  if (typeof window === "undefined") return;
  void fetch("/api/properties/process", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
  }).catch(() => {});
}

export async function upsertProperty(
  property: Property,
  options?: UpsertPropertyOptions,
): Promise<Property> {
  const db = getDb();
  if (!db) throw new Error("Firebase is not configured");

  // Per-photo timeouts already guard upload + URL fetch. Outer budget must cover
  // compress slack too - old 90s*n was too tight for 10 photos (upload+URL ≈ 110s each).
  const photoCount = Math.max(1, property.images.length || 1);
  const perPhotoBudget = PHOTO_UPLOAD_TIMEOUT_MS + PHOTO_URL_TIMEOUT_MS * PHOTO_URL_ATTEMPTS + 15_000;
  const uploadBudget = perPhotoBudget * photoCount;


  const images = await withTimeout(
    resolvePropertyImages(
      property.id,
      property.images,
      options?.imageFiles,
      options?.onPhotoProgress,
    ),
    uploadBudget,
    "Photo upload",
  );

  const unresolved = images.find(
    (url) => url.startsWith("blob:") || url.startsWith("data:") || !isStoredImageUrl(url),
  );
  if (unresolved) {
    throw new Error("Photo upload did not finish. Wait for photos to finish, then try again.");
  }
  if (property.images.length > 0 && images.length === 0) {
    throw new Error("No photos were uploaded successfully. Try again with smaller images.");
  }
  if (images.length !== property.images.length) {
    throw new Error(
      `Photo upload incomplete (${images.length} of ${property.images.length}). Try again.`,
    );
  }

  const next = { ...property, images };

  // Admin panel: persist via Admin SDK so on-behalf ownerUserId never hits rules gaps.
  if (options?.adminWrite) {
    const { adminApiJson } = await import("@/lib/admin/admin-api");
    try {
      const result = await withTimeout(
        adminApiJson<{ property?: Property }>(options.adminWrite.getIdToken, "/api/admin/properties", {
          method: "PUT",
          body: JSON.stringify({ property: next }),
        }),
        FIRESTORE_WRITE_TIMEOUT_MS,
        "Property save",
      );
      requestPhotoProcessing(property.id);
      return result.property ? { ...next, ...result.property, images: result.property.images ?? next.images } : next;
    } catch (error) {
      const err = error as { code?: string; message?: string };
      console.error(`[upsertProperty:${property.id}] Admin API write failed`, {
        code: err?.code,
        message: err?.message,
        imageCount: images.length,
      });
      throw error;
    }
  }

  const ref = doc(db, COLLECTION, property.id);
  const existing = await getDoc(ref);
  const payload = toFirestorePayload(next);

  if (!existing.exists()) {
    payload.createdAt = serverTimestamp();
    delete payload.rejectionReason;
    // Safety: FieldValue delete sentinels are invalid on create without merge.
    for (const [key, value] of Object.entries(payload)) {
      if (isFieldValueSentinel(value) && String((value as { _methodName?: string })._methodName ?? "").includes("Delete")) {
        delete payload[key];
      }
    }
  } else {
    if (!next.rejectionReason) {
      payload.rejectionReason = deleteField();
      payload.rejectionEmailSentAt = deleteField();
      payload.rejectionEmailClaimedAt = deleteField();
    }
    if (!isYouTubeVideoId(next.youtubeVideoId)) {
      payload.youtubeVideoId = deleteField();
    }
  }

  // Final safety: never send undefined (nested or top-level)
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined) delete payload[key];
  }

  try {
    if (!existing.exists()) {
      await withTimeout(setDoc(ref, payload), FIRESTORE_WRITE_TIMEOUT_MS, "Property save");
    } else {
      await withTimeout(
        setDoc(ref, payload, { merge: true }),
        FIRESTORE_WRITE_TIMEOUT_MS,
        "Property save",
      );
    }
  } catch (error) {
    const err = error as { code?: string; message?: string };
    console.error(`[upsertProperty:${property.id}] Firestore write failed`, {
      code: err?.code,
      message: err?.message,
      imageCount: images.length,
      keys: Object.keys(payload),
      fieldTypes: Object.fromEntries(
        Object.entries(payload).map(([key, value]) => [
          key,
          Array.isArray(value) ? `array(${value.length})` : isFieldValueSentinel(value) ? "FieldValue" : typeof value,
        ]),
      ),
    });
    throw error;
  }
  requestPhotoProcessing(property.id);
  return next;
}

export async function deleteProperty(id: string): Promise<void> {
  const db = getDb();
  if (!db) throw new Error("Firebase is not configured");
  await deleteDoc(doc(db, COLLECTION, id));
}

/** Delete every document in the properties collection (QA / demo reset). */
export async function clearAllProperties(): Promise<number> {
  const db = getDb();
  if (!db) throw new Error("Firebase is not configured");

  const existing = await getDocs(collection(db, COLLECTION));
  if (existing.empty) return 0;

  const chunkSize = 400;
  const docs = existing.docs;
  for (let i = 0; i < docs.length; i += chunkSize) {
    const chunk = docs.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    chunk.forEach((item) => batch.delete(item.ref));
    await batch.commit();
  }
  return docs.length;
}
