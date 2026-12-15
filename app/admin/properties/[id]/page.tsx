"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AdminPropertyDetailBody } from "@/components/admin/admin-property-detail";
import { ConfirmDeleteButton } from "@/components/admin/confirm-delete-button";
import { PropertySoldButton } from "@/components/admin/property-sold-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HistoryBackButton } from "@/components/ui/history-back-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { listingBadge, statusLabel } from "@/lib/format";
import { adminApiJson } from "@/lib/admin/admin-api";
import { useAdminAuth } from "@/lib/admin-auth-context";
import { useMockStore } from "@/lib/mock-store-context";
import { buildStatusChangePatch } from "@/lib/property-status";
import type { Property } from "@/lib/types";

export default function AdminPropertyDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = typeof params.id === "string" ? params.id : "";
  const { admin, getIdToken } = useAdminAuth();
  const { properties, developers, users, updateProperty, deleteProperty } = useMockStore();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [rejectPending, setRejectPending] = useState(false);

  const property = useMemo(
    () => properties.find((item) => item.id === id) ?? null,
    [properties, id],
  );

  const owner = property ? users.find((user) => user.id === property.ownerUserId) : undefined;
  const dealer = property?.developerId
    ? developers.find((item) => item.id === property.developerId)
    : undefined;
  const dealerBlocksApproval = Boolean(dealer && dealer.status !== "ACTIVE");

  async function approve(target: Property) {
    if (dealerBlocksApproval) {
      toast.error("Approve the dealer account before publishing this listing.");
      return;
    }
    await updateProperty(
      target.id,
      buildStatusChangePatch(target, {
        status: "PUBLISHED",
        by: admin?.fullName ?? admin?.email ?? "Admin",
        clearRejectionReason: true,
      }),
    );
    toast.success("Property published");
  }

  async function reject(target: Property) {
    const reason = rejectReason.trim();
    if (!reason) {
      setRejectError("Please provide a reason for rejection");
      return;
    }
    setRejectError(null);
    setRejectPending(true);
    try {
      await adminApiJson(getIdToken, `/api/admin/properties/${target.id}/reject`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      toast.message("Property rejected");
      setRejectOpen(false);
      setRejectReason("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not reject property.";
      toast.error(message);
    } finally {
      setRejectPending(false);
    }
  }

  if (!property) {
    return (
      <div className="space-y-4 py-10">
        <p className="text-sm text-muted-foreground">Property not found.</p>
        <Button asChild variant="outline">
          <Link href="/admin/properties">Back to properties</Link>
        </Button>
      </div>
    );
  }

  const submitterName = owner?.fullName ?? "Unknown";
  const submitterEmail = owner?.email;
  const submitterPhone = property.contactPhone || owner?.phone;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-3">
          <HistoryBackButton fallbackHref="/admin/properties" label="Back" />
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  property.status === "PENDING_APPROVAL"
                    ? "pending"
                    : property.status === "REJECTED"
                      ? "rejected"
                      : "outline"
                }
              >
                {statusLabel(property.status)}
              </Badge>
              <Badge variant={property.listingType === "DIRECT_OWNER" ? "owner" : "verified"}>
                {listingBadge(property.listingType)}
              </Badge>
            </div>
            <h1 className="font-serif text-3xl text-forest">{property.title}</h1>
          </div>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[220px]">
          <Button asChild variant="outline">
            <Link href={`/admin/properties/add?edit=${property.id}`}>Edit listing</Link>
          </Button>
          <PropertySoldButton property={property} size="default" />
          {property.status === "PENDING_APPROVAL" ? (
            <>
              {dealerBlocksApproval ? (
                <p className="border border-amber-600/25 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  Dealer account is not active yet. Approve the dealer before publishing.
                </p>
              ) : null}
              <Button disabled={dealerBlocksApproval} onClick={() => void approve(property)}>
                Approve & publish
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setRejectReason("");
                  setRejectOpen(true);
                }}
              >
                Reject
              </Button>
            </>
          ) : null}
          <ConfirmDeleteButton
            variant="link"
            label={property.title}
            description="Permanently removes this listing. This cannot be undone."
            onConfirm={async () => {
              await deleteProperty(property.id);
              toast.success(`Deleted “${property.title}”.`);
              router.push("/admin/properties");
            }}
          />
        </div>
      </div>

      <AdminPropertyDetailBody
        property={property}
        submitterName={submitterName}
        submitterEmail={submitterEmail}
        submitterPhone={submitterPhone}
      />

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent className="bg-ivory sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">Reject submission</DialogTitle>
            <DialogDescription>
              Leave a reason the seller will see on their listings page. If they have a real email on
              file, we also notify them by email.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            rows={4}
            className="bg-white"
            placeholder="e.g. Missing title documents, price inconsistency, duplicate listing"
            value={rejectReason}
            onChange={(event) => {
              setRejectReason(event.target.value);
              if (rejectError) setRejectError(null);
            }}
          />
          {rejectError ? (
            <p className="text-sm text-destructive" role="alert">
              {rejectError}
            </p>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={rejectPending}
              onClick={() => void reject(property)}
            >
              {rejectPending ? "Rejecting…" : "Confirm reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
