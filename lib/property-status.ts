import type { Property, PropertyStatus, PropertyStatusHistoryEntry } from "@/lib/types";

export function appendPropertyStatusHistory(
  property: Property,
  entry: Omit<PropertyStatusHistoryEntry, "at"> & { at?: string },
): PropertyStatusHistoryEntry[] {
  const next: PropertyStatusHistoryEntry = {
    status: entry.status,
    at: entry.at ?? new Date().toISOString(),
  };
  if (entry.reason) next.reason = entry.reason;
  if (entry.by) next.by = entry.by;
  return [...(property.statusHistory ?? []), next].slice(-12);
}

export function buildStatusChangePatch(
  property: Property,
  input: {
    status: PropertyStatus;
    reason?: string | null;
    by?: string;
    clearRejectionReason?: boolean;
  },
): Partial<Property> {
  const at = new Date().toISOString();
  const history = appendPropertyStatusHistory(property, {
    status: input.status,
    reason: input.reason ?? undefined,
    by: input.by,
    at,
  });

  const patch: Partial<Property> = {
    status: input.status,
    statusUpdatedAt: at,
    statusHistory: history,
  };

  if (input.clearRejectionReason || input.status !== "REJECTED") {
    patch.rejectionReason = undefined;
  } else if (input.reason) {
    patch.rejectionReason = input.reason;
  }

  return patch;
}

/** Sold (or, for rentals, let out) listings stay on the public site with a Sold/Rented tag. */
export function isSoldProperty(property: Pick<Property, "status">): boolean {
  return property.status === "SOLD";
}

/** "Rented" for rental listings, "Sold" for everything else. */
export function soldLabel(property: Pick<Property, "purpose">): string {
  return property.purpose === "RENT" ? "Rented" : "Sold";
}
