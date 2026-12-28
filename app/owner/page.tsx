"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  SellerListingActions,
  SellerRejectionNotice,
} from "@/components/properties/seller-listing-status";
import { useMockAuth } from "@/lib/mock-auth-context";
import { useMockStore } from "@/lib/mock-store-context";
import { markListingsViewed } from "@/lib/listings-notifications";
import { formatDate, formatPrice, inquiryChannelLabel } from "@/lib/format";

export default function OwnerPage() {
  const { user } = useMockAuth();
  const { properties, inquiries } = useMockStore();

  useEffect(() => {
    if (user?.id) markListingsViewed(user.id);
  }, [user?.id]);

  if (!user) return null;

  const mine = properties.filter((property) => property.ownerUserId === user.id);
  const mineIds = mine.map((property) => property.id);
  const myInquiries = inquiries.filter((inquiry) => mineIds.includes(inquiry.propertyId));

  return (
    <div className="space-y-12">
      <section className="flex items-center justify-between">
        <div>
          <p className="type-eyebrow">My properties</p>
          <h2 className="font-serif text-3xl">Listings</h2>
        </div>
        <Button asChild>
          <Link href="/owner/add-property">Add property</Link>
        </Button>
      </section>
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
              editHref={`/owner/add-property?edit=${property.id}`}
            />
          </div>
        ))}
        {mine.length === 0 && (
          <p className="py-8 text-sm text-muted-foreground">No listings yet. Add a residence to begin.</p>
        )}
      </div>

      <section>
        <p className="type-eyebrow">My inquiries</p>
        <h2 className="font-serif text-3xl">Conversations</h2>
        <div className="mt-6 divide-y divide-forest/10 border-y border-forest/10">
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
            <p className="py-8 text-sm text-muted-foreground">No inquiries on your homes yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}
