"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CommissionRateEditor } from "@/components/commission/commission-rate-editor";
import { DealerResubmitDialog } from "@/components/dealers/dealer-resubmit-dialog";
import {
  SellerListingActions,
  SellerRejectionNotice,
} from "@/components/properties/seller-listing-status";
import { formatDate, formatPrice, inquiryChannelLabel } from "@/lib/format";
import { useMockAuth } from "@/lib/mock-auth-context";
import { markListingsViewed } from "@/lib/listings-notifications";
import { markDealerAccountViewed } from "@/lib/dealer-notifications";
import { ensureSelfRegisteredDealer } from "@/lib/firestore/developers";
import { getUserDoc } from "@/lib/firestore/users";
import { isFirebaseConfigured } from "@/lib/firebase/client";
import { useMockStore } from "@/lib/mock-store-context";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Tab = "listings" | "leads" | "settings";

function DealerDashboard() {
  const { user } = useMockAuth();
  const searchParams = useSearchParams();
  const initialTab =
    searchParams.get("tab") === "settings" || searchParams.get("tab") === "commission"
      ? "settings"
      : "listings";
  const { properties, inquiries, getDeveloperForUser, updateDeveloper } = useMockStore();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [resubmitOpen, setResubmitOpen] = useState(false);

  const developer = user ? getDeveloperForUser(user.id) : undefined;
  const mine = useMemo(
    () =>
      properties.filter(
        (property) =>
          property.ownerUserId === user?.id ||
          (developer && property.developerId === developer.id),
      ),
    [properties, user?.id, developer],
  );
  const mineIds = mine.map((property) => property.id);
  const myInquiries = inquiries.filter((inquiry) => mineIds.includes(inquiry.propertyId));

  useEffect(() => {
    if (user?.id && tab === "listings") markListingsViewed(user.id);
    if (user?.id) markDealerAccountViewed(user.id);
  }, [user?.id, tab]);

  /** Backfill dealer docs that only exist as users/{uid} (pre-Firestore developers bug). */
  useEffect(() => {
    if (!user || user.role !== "DEALER" || !isFirebaseConfigured()) return;
    if (getDeveloperForUser(user.id)) return;

    let cancelled = false;
    void (async () => {
      try {
        const profile = await getUserDoc(user.id);
        if (!profile || cancelled) return;
        await ensureSelfRegisteredDealer({
          uid: user.id,
          companyName: profile.agencyName?.trim() || profile.fullName,
          contactPerson: profile.fullName,
          registrationNumber: profile.registrationNumber,
        });
      } catch (error) {
        console.error("[dealer] could not backfill dealer profile", error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, getDeveloperForUser]);

  if (!user) return null;

  const tabs: { id: Tab; label: string }[] = [
    { id: "listings", label: "My Listings" },
    { id: "leads", label: "My Leads" },
    { id: "settings", label: "Settings" },
  ];

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="type-eyebrow">Dealer desk</p>
          <h2 className="font-serif text-3xl">{developer?.companyName ?? "Your inventory"}</h2>
          {developer?.status === "PENDING_REVIEW" && (
            <p className="mt-2 text-sm text-amber-800">
              Your dealer account is pending review. Listings will wait until Admin approves your
              agency.
            </p>
          )}
          {developer?.status === "REJECTED" && (
            <div className="mt-3 max-w-xl space-y-3">
              <div className="border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                <p className="font-medium">Your dealer account was not approved.</p>
                {developer.rejectionReason ? (
                  <p className="mt-1.5 text-destructive/90">{developer.rejectionReason}</p>
                ) : null}
                <p className="mt-2 text-xs text-destructive/80">
                  Fix the details below, then resubmit for review.
                </p>
              </div>
              <Button
                type="button"
                className="border-transparent bg-forest text-ivory hover:bg-forest-800 hover:text-ivory"
                onClick={() => setResubmitOpen(true)}
              >
                Edit &amp; Resubmit
              </Button>
            </div>
          )}
        </div>
        <Button asChild>
          <Link href="/dealer/add-property">Add property</Link>
        </Button>
      </section>

      {developer?.status === "REJECTED" ? (
        <DealerResubmitDialog
          open={resubmitOpen}
          onOpenChange={setResubmitOpen}
          developer={developer}
          userId={user.id}
          onResubmit={async (developerId, patch) => {
            await updateDeveloper(developerId, patch);
            markDealerAccountViewed(user.id);
            toast.success("Resubmitted for review. We'll notify you when Admin decides.");
          }}
        />
      ) : null}

      <div className="flex flex-wrap gap-2 border-b border-forest/10 pb-0">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              "border-b-2 px-3 pb-3 text-xs uppercase tracking-[0.14em] transition-colors duration-200",
              tab === item.id
                ? "border-gold text-forest"
                : "border-transparent text-muted-foreground hover:text-forest",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "listings" && (
        <div className="divide-y divide-forest/10 border-y border-forest/10">
          {mine.map((property) => (
            <div
              key={property.id}
              className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-4">
                <Link
                  href={`/property/${property.id}`}
                  className="relative h-16 w-24 shrink-0 overflow-hidden bg-cream"
                  aria-label={`View ${property.title}`}
                >
                  {property.images[0] ? (
                    property.images[0].startsWith("data:") || property.images[0].startsWith("blob:") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={property.images[0]} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                    ) : (
                      <Image
                        src={property.images[0]}
                        alt=""
                        fill
                        className="object-cover"
                        sizes="96px"
                      />
                    )
                  ) : null}
                </Link>
                <div className="min-w-0">
                  <Link href={`/property/${property.id}`} className="font-medium text-forest hover:underline">
                    {property.title}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {property.city} · {formatPrice(property.price)}
                  </p>
                  <SellerRejectionNotice property={property} />
                </div>
              </div>
              <SellerListingActions
                property={property}
                editHref={`/dealer/add-property?edit=${property.id}`}
              />
            </div>
          ))}
          {mine.length === 0 && (
            <p className="py-8 text-sm text-muted-foreground">No listings yet. Add inventory to begin.</p>
          )}
        </div>
      )}

      {tab === "leads" && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Lead volume on your listings (read-only). Sales reps own pipeline management.
          </p>
          <div className="divide-y divide-forest/10 border-y border-forest/10">
            {myInquiries.map((inquiry) => {
              const property = properties.find((item) => item.id === inquiry.propertyId);
              return (
                <div key={inquiry.id} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-medium text-forest">{property?.title ?? inquiry.propertyId}</p>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant={inquiry.channel === "PLATFORM_ASSISTED" ? "platform" : "direct"}>
                        {inquiryChannelLabel(inquiry.channel)}
                      </Badge>
                      <Badge variant="outline">{inquiry.status.replace("_", " ")}</Badge>
                    </div>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{inquiry.notes}</p>
                  <p className="mt-1 text-xs uppercase tracking-[0.12em] text-muted-foreground">
                    {formatDate(inquiry.createdAt)}
                  </p>
                </div>
              );
            })}
            {myInquiries.length === 0 && (
              <p className="py-8 text-sm text-muted-foreground">No leads on your listings yet.</p>
            )}
          </div>
        </div>
      )}

      {tab === "settings" && (
        <div className="max-w-lg space-y-6 border border-forest/10 bg-white p-6">
          <div>
            <h3 className="font-serif text-xl text-forest">Agency settings</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Your commission rate is shared with Bharwana Admin. Changes here update the same
              field Admin sees on Dealers — no refresh needed on either side.
            </p>
          </div>
          {developer ? (
            <CommissionRateEditor
              rate={developer.commissionRate}
              onSave={async (nextRate) => {
                await updateDeveloper(developer.id, { commissionRate: nextRate });
              }}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Loading your dealer profile… If this persists, refresh the page.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default function DealerDashboardPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
      <DealerDashboard />
    </Suspense>
  );
}
