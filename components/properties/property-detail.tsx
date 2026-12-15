"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Bath, BedDouble, Maximize2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HistoryBackButton } from "@/components/ui/history-back-button";
import { InquiryModal } from "@/components/inquiries/inquiry-modal";
import { PropertyGallery } from "@/components/properties/property-gallery";
import { PropertySaveButton } from "@/components/properties/property-save-button";
import { PropertyShareButton } from "@/components/properties/property-share-button";
import { PropertyVideo } from "@/components/properties/property-video";
import { useMockAuth } from "@/lib/mock-auth-context";
import { formatArea, formatDate, formatPrice, formatPriceFull, listingBadge, statusLabel } from "@/lib/format";
import { propertyHighlightDisplay } from "@/lib/property-features";
import { isSoldProperty, soldLabel } from "@/lib/property-status";
import { cleanListingTitle } from "@/lib/seo/property-meta";
import type { Property } from "@/lib/types";

const MiniMap = dynamic(() => import("@/components/map/map-canvas").then((mod) => mod.MiniMap), { ssr: false });

/** Loads Google Maps only when the map scrolls near the screen, so it stays off the first paint. */
function LazyMiniMap({ property }: { property: Property }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || visible) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setVisible(true);
      },
      { rootMargin: "300px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div ref={ref}>
      {visible ? (
        <MiniMap property={property} />
      ) : (
        <div className="flex h-52 items-center justify-center bg-cream/50 text-xs text-muted-foreground sm:h-64">
          Map
        </div>
      )}
    </div>
  );
}

export function PropertyDetail({
  property,
  hideTitle = false,
}: {
  property: Property;
  hideTitle?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { user, isReady } = useMockAuth();
  const ownerListing = property.listingType === "DIRECT_OWNER";
  const TitleTag = hideTitle ? "p" : "h1";
  const title = cleanListingTitle(property.title);

  // Read ?intent from the URL after mount: useSearchParams() here would drop the whole page
  // out of the server HTML (client-only render), hiding title, price and specs from Google.
  useEffect(() => {
    if (!isReady || !user) return;
    if (new URLSearchParams(window.location.search).get("intent") === "contact") {
      setOpen(true);
    }
  }, [isReady, user]);

  const specs = useMemo(() => {
    const highlighted = propertyHighlightDisplay(property).filter((item) => item.key !== "price");
    if (highlighted.length > 0) return highlighted;
    const category = property.category ?? "HOME";
    const area = {
      key: "area",
      label: "Area",
      value: formatArea(property.areaSqft, {
        areaValue: property.areaValue,
        areaUnit: property.areaUnit,
      }),
      icon: Maximize2,
    };
    if (category === "PLOTS" || category === "COMMERCIAL") return [area];
    return [
      { key: "bedrooms", label: "Bedrooms", value: String(property.bedrooms), icon: BedDouble },
      { key: "bathrooms", label: "Bathrooms", value: String(property.bathrooms), icon: Bath },
      area,
    ];
  }, [property]);

  const tags = property.featureTags ?? [];

  const primaryCta = ownerListing ? "How to proceed" : "Inquire / book visit";
  const sold = isSoldProperty(property);
  const soldWord = soldLabel(property);
  const callHref = "tel:+923001713811";
  const whatsappHref = `https://wa.me/923001713811?text=${encodeURIComponent(
    `Hi Bharwana Estates, I'm interested in ${property.title}`,
  )}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 pb-28 sm:px-6 lg:pb-10">
      <div className="mb-6">
        <HistoryBackButton fallbackHref="/properties" label="Back" />
      </div>
      {/* Phone order: photos, then title/price/specs, then description and map. Desktop keeps the side panel. */}
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12">
        <div className="relative min-w-0 lg:col-start-1 lg:row-start-1">
          <PropertyGallery
            images={property.images}
            title={title}
            youtubeVideoId={property.youtubeVideoId}
          />
          {sold ? (
            <span className="pointer-events-none absolute left-3 top-3 z-10 rounded-md bg-[#9B1C1C] px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.24em] text-white shadow-lg sm:left-4 sm:top-4 sm:text-sm">
              {soldWord}
            </span>
          ) : null}
        </div>
        <aside className="min-w-0 lg:sticky lg:top-[calc(var(--site-header-height)+1rem)] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={ownerListing ? "owner" : "verified"} className="rounded-full uppercase">
              {listingBadge(property.listingType)}
            </Badge>
            {sold ? (
              <span className="rounded-full bg-[#9B1C1C] px-3 py-0.5 text-xs font-bold uppercase tracking-[0.18em] text-white">
                {soldWord}
              </span>
            ) : null}
          </div>
          <TitleTag className="mt-4 font-serif text-3xl leading-tight sm:text-4xl">{title}</TitleTag>
          <p className="mt-2 text-sm text-muted-foreground">
            {property.address}, {property.city}
          </p>
          <p className="mt-6 font-serif text-3xl text-gold-700 sm:text-4xl">{formatPrice(property.price)}</p>
          <p className="text-xs text-muted-foreground">{formatPriceFull(property.price)}</p>
          <div className="mt-6 grid grid-cols-3 gap-3 rounded-2xl border-y border-forest/10 py-5">
            {specs.map((spec) => (
              <div key={spec.key ?? spec.label} className="min-w-0">
                <spec.icon className="h-4 w-4 text-gold" />
                <p className="mt-2 truncate text-sm font-semibold text-forest">{spec.value}</p>
                <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{spec.label}</p>
              </div>
            ))}
          </div>
          {tags.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-forest/10 bg-cream/80 px-3 py-1 text-xs font-medium text-forest/80"
                >
                  {tag}
                </span>
              ))}
            </div>
          ) : null}
          <p className="mt-4 text-xs uppercase tracking-[0.14em] text-muted-foreground">
            {statusLabel(property.status)} · Listed {formatDate(property.createdAt)}
          </p>
          <div className="mt-6 flex flex-col gap-3">
            {sold ? (
              <>
                <p className="rounded-2xl border border-[#9B1C1C]/20 bg-[#9B1C1C]/[0.06] px-4 py-3 text-sm text-[#7A1616]">
                  This property has been {soldWord.toLowerCase()}. Browse similar homes that are still available.
                </p>
                <Button asChild size="lg" className="w-full rounded-full">
                  <Link href="/properties">See available properties</Link>
                </Button>
              </>
            ) : (
              <Button size="lg" className="w-full rounded-full" onClick={() => setOpen(true)}>
                {primaryCta}
              </Button>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <PropertySaveButton
                propertyId={property.id}
                showLabel
                variant="detail"
                className="w-full sm:flex-1"
              />
              <PropertyShareButton property={property} className="w-full sm:flex-1" />
            </div>
          </div>
        </aside>
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <div>
            <p className="type-eyebrow">The residence</p>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-forest/80 sm:text-lg">
              {property.description}
            </p>
          </div>
          <PropertyVideo youtubeVideoId={property.youtubeVideoId} />
          <div className="mt-10">
            <p className="mb-3 type-eyebrow">Location</p>
            <LazyMiniMap property={property} />
          </div>
        </div>
      </div>

      {/* Phone sticky actions — padded page bottom so content isn't covered */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-forest/10 bg-ivory/95 px-3 pt-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom,0px))] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-7xl gap-2">
          <a
            href={callHref}
            className="inline-flex h-11 min-w-[2.75rem] flex-1 items-center justify-center rounded-full border border-forest/20 bg-white text-sm font-medium text-forest transition hover:bg-cream"
          >
            Call
          </a>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 min-w-[2.75rem] flex-1 items-center justify-center rounded-full border border-[#25D366]/40 bg-[#25D366]/10 text-sm font-medium text-[#128C7E] transition hover:bg-[#25D366]/20"
          >
            WhatsApp
          </a>
          {sold ? (
            <Button asChild size="lg" className="h-11 flex-[1.35] rounded-full px-3 text-sm">
              <Link href="/properties">See available</Link>
            </Button>
          ) : (
            <Button size="lg" className="h-11 flex-[1.35] rounded-full px-3 text-sm" onClick={() => setOpen(true)}>
              {ownerListing ? "Proceed" : "Inquire"}
            </Button>
          )}
        </div>
      </div>

      {sold ? null : <InquiryModal property={property} open={open} onOpenChange={setOpen} />}
    </div>
  );
}
