import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { getDb } from "@/lib/firebase/client";
import { FIRESTORE_WRITE_TIMEOUT_MS } from "@/lib/firestore/errors";
import {
  DEFAULT_DEALER_COMMISSION_RATE,
  type Developer,
  type DeveloperOrigin,
  type DeveloperStatus,
  type DeveloperStatusHistoryEntry,
} from "@/lib/types";
import { withTimeout } from "@/lib/utils";

const COLLECTION = "developers";

function createdAtIso(value: unknown): string | undefined {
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
  return undefined;
}

function mapStatusHistory(raw: unknown): DeveloperStatusHistoryEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const entries: DeveloperStatusHistoryEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const status = String(row.status ?? "") as DeveloperStatus;
    if (status !== "PENDING_REVIEW" && status !== "ACTIVE" && status !== "REJECTED") continue;
    const at = typeof row.at === "string" ? row.at : "";
    if (!at) continue;
    const entry: DeveloperStatusHistoryEntry = { status, at };
    if (typeof row.reason === "string" && row.reason.trim()) entry.reason = row.reason.trim();
    if (typeof row.by === "string" && row.by.trim()) entry.by = row.by.trim();
    entries.push(entry);
  }
  return entries.length ? entries : undefined;
}

function mapDeveloper(id: string, data: Record<string, unknown>): Developer {
  const statusRaw = String(data.status ?? "PENDING_REVIEW");
  const status: DeveloperStatus =
    statusRaw === "ACTIVE" || statusRaw === "REJECTED" || statusRaw === "PENDING_REVIEW"
      ? statusRaw
      : "PENDING_REVIEW";

  return {
    id,
    companyName: String(data.companyName ?? ""),
    contactPerson: String(data.contactPerson ?? ""),
    commissionRate:
      typeof data.commissionRate === "number" ? data.commissionRate : DEFAULT_DEALER_COMMISSION_RATE,
    dealerUserId: data.dealerUserId ? String(data.dealerUserId) : undefined,
    status,
    origin: (data.origin as DeveloperOrigin) ?? "SELF_REGISTERED",
    registrationNumber: data.registrationNumber ? String(data.registrationNumber) : undefined,
    accountDeleted: data.accountDeleted === true ? true : undefined,
    createdAt: createdAtIso(data.createdAt),
    rejectionReason: data.rejectionReason ? String(data.rejectionReason) : undefined,
    statusUpdatedAt: typeof data.statusUpdatedAt === "string" ? data.statusUpdatedAt : undefined,
    statusHistory: mapStatusHistory(data.statusHistory),
  };
}

function toPayload(developer: Developer): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    companyName: developer.companyName.trim(),
    contactPerson: developer.contactPerson.trim(),
    commissionRate: developer.commissionRate,
    status: developer.status,
    origin: developer.origin,
  };
  if (developer.dealerUserId) payload.dealerUserId = developer.dealerUserId;
  if (developer.registrationNumber) payload.registrationNumber = developer.registrationNumber.trim();
  if (developer.accountDeleted === true) payload.accountDeleted = true;
  if (developer.statusUpdatedAt) payload.statusUpdatedAt = developer.statusUpdatedAt;
  if (developer.rejectionReason?.trim()) payload.rejectionReason = developer.rejectionReason.trim();
  if (developer.statusHistory?.length) {
    payload.statusHistory = developer.statusHistory.map((entry) => {
      const item: Record<string, unknown> = { status: entry.status, at: entry.at };
      if (entry.reason) item.reason = entry.reason;
      if (entry.by) item.by = entry.by;
      return item;
    });
  }
  return payload;
}

/** All dealers for admins; pass `dealerUserId` for a dealer's own record (rules allow only that). */
export function subscribeDevelopers(
  onData: (developers: Developer[]) => void,
  onError?: (error: Error) => void,
  dealerUserId?: string,
): Unsubscribe | null {
  const db = getDb();
  if (!db) return null;

  return onSnapshot(
    dealerUserId
      ? query(collection(db, COLLECTION), where("dealerUserId", "==", dealerUserId))
      : collection(db, COLLECTION),
    (snap) => {
      onData(snap.docs.map((item) => mapDeveloper(item.id, item.data())));
    },
    (error) => onError?.(error),
  );
}

export async function findDeveloperByUserId(uid: string): Promise<Developer | null> {
  const db = getDb();
  if (!db) return null;

  const snap = await getDocs(query(collection(db, COLLECTION), where("dealerUserId", "==", uid)));
  const first = snap.docs[0];
  if (!first) return null;
  return mapDeveloper(first.id, first.data());
}

export async function createDeveloperDoc(developer: Developer): Promise<Developer> {
  const db = getDb();
  if (!db) throw new Error("Firebase is not configured");

  const payload = {
    ...toPayload(developer),
    createdAt: serverTimestamp(),
  };

  await withTimeout(
    setDoc(doc(db, COLLECTION, developer.id), payload),
    FIRESTORE_WRITE_TIMEOUT_MS,
    "Dealer profile save",
  );

  return developer;
}

export async function updateDeveloperDoc(id: string, patch: Partial<Developer>): Promise<void> {
  const db = getDb();
  if (!db) throw new Error("Firebase is not configured");

  const payload: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (key === "id") continue;
    if (value === undefined) {
      // Allow clearing rejectionReason on approve via deleteField from callers that set null sentinel —
      // Partial<Developer> uses undefined; client approve should omit or we handle explicitly below.
      continue;
    }
    payload[key] = value;
  }

  // Approving / leaving REJECTED clears the reason when patch explicitly sets undefined via helper.
  if ("rejectionReason" in patch && patch.rejectionReason === undefined) {
    payload.rejectionReason = deleteField();
    payload.rejectionEmailSentAt = deleteField();
    payload.rejectionEmailClaimedAt = deleteField();
  }

  if (Object.keys(payload).length === 0) return;

  await withTimeout(
    updateDoc(doc(db, COLLECTION, id), { ...payload, updatedAt: serverTimestamp() }),
    FIRESTORE_WRITE_TIMEOUT_MS,
    "Dealer profile update",
  );
}

export async function deleteDeveloperDoc(id: string): Promise<void> {
  const db = getDb();
  if (!db) throw new Error("Firebase is not configured");

  await withTimeout(
    deleteDoc(doc(db, COLLECTION, id)),
    FIRESTORE_WRITE_TIMEOUT_MS,
    "Dealer profile delete",
  );
}

/** Idempotent self-registered dealer profile used by signup + desk self-heal. */
export async function ensureSelfRegisteredDealer(input: {
  uid: string;
  companyName: string;
  contactPerson: string;
  registrationNumber?: string;
  commissionRate?: number;
}): Promise<Developer> {
  const existing = await findDeveloperByUserId(input.uid);
  if (existing) return existing;

  const developer: Developer = {
    id: `d-${input.uid}`,
    companyName: input.companyName.trim() || "Agency",
    contactPerson: input.contactPerson.trim() || "Dealer",
    commissionRate: input.commissionRate ?? DEFAULT_DEALER_COMMISSION_RATE,
    dealerUserId: input.uid,
    status: "PENDING_REVIEW",
    origin: "SELF_REGISTERED",
    registrationNumber: input.registrationNumber?.trim() || undefined,
  };

  return createDeveloperDoc(developer);
}
