import { collection, deleteDoc, doc, onSnapshot, updateDoc, type Unsubscribe } from "firebase/firestore";
import { getDb } from "@/lib/firebase/client";
import {
  FACEBOOK_LEADS_COLLECTION,
  isFacebookLeadStatus,
  type FacebookLead,
  type FacebookLeadField,
  type FacebookLeadStatus,
} from "@/lib/facebook-leads";

function mapLead(id: string, data: Record<string, unknown>): FacebookLead {
  const fields = Array.isArray(data.fields)
    ? (data.fields as Record<string, unknown>[]).map(
        (f): FacebookLeadField => ({ name: String(f?.name ?? ""), value: String(f?.value ?? "") }),
      )
    : [];
  return {
    id,
    fullName: String(data.fullName ?? ""),
    phone: String(data.phone ?? ""),
    email: String(data.email ?? ""),
    city: String(data.city ?? ""),
    fields,
    formId: String(data.formId ?? ""),
    formName: String(data.formName ?? ""),
    campaignName: String(data.campaignName ?? ""),
    adName: String(data.adName ?? ""),
    platform: String(data.platform ?? ""),
    status: isFacebookLeadStatus(data.status) ? data.status : "NEW",
    notes: String(data.notes ?? ""),
    createdAt: String(data.createdAt ?? data.receivedAt ?? new Date(0).toISOString()),
    fetchError: String(data.fetchError ?? ""),
  };
}

export function subscribeFacebookLeads(
  onData: (leads: FacebookLead[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe | null {
  const db = getDb();
  if (!db) return null;

  return onSnapshot(
    collection(db, FACEBOOK_LEADS_COLLECTION),
    (snap) => {
      const list = snap.docs
        .map((item) => mapLead(item.id, item.data()))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(list);
    },
    (error) => onError?.(error),
  );
}

export async function updateFacebookLead(
  id: string,
  patch: { status?: FacebookLeadStatus; notes?: string },
): Promise<void> {
  const db = getDb();
  if (!db) throw new Error("Firebase is not configured");
  await updateDoc(doc(db, FACEBOOK_LEADS_COLLECTION, id), { ...patch, updatedAt: new Date().toISOString() });
}

export async function deleteFacebookLead(id: string): Promise<void> {
  const db = getDb();
  if (!db) throw new Error("Firebase is not configured");
  await deleteDoc(doc(db, FACEBOOK_LEADS_COLLECTION, id));
}
