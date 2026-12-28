"use client";

import Image from "next/image";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Loader2, Play, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { PropertyVideoSlide } from "@/components/properties/property-video";
import { cn } from "@/lib/utils";
import { getThumbnailUrl, isYouTubeVideoId } from "@/lib/youtube";

function isInlineImageSrc(src: string) {
  return src.startsWith("data:") || src.startsWith("blob:");
}

function GalleryImage({
  src,
  alt,
  fill = false,
  priority = false,
  className,
  sizes,
  onLoad,
}: {
  src: string;
  alt: string;
  fill?: boolean;
  priority?: boolean;
  className?: string;
  sizes?: string;
  onLoad?: () => void;
}) {
  if (isInlineImageSrc(src)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className={cn(fill ? "h-full w-full object-cover" : className)}
        onLoad={onLoad}
      />
    );
  }
  if (fill) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        className={cn("object-cover", className)}
        sizes={sizes}
        priority={priority}
        onLoad={onLoad}
      />
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      width={1600}
      height={1200}
      className={className}
      sizes={sizes}
      quality={85}
      priority={priority}
      onLoad={onLoad}
    />
  );
}

function preloadAdjacentImages(images: string[], active: number) {
  if (images.length < 2 || typeof window === "undefined") return;
  const total = images.length;
  const neighbors = [
    images[(active - 1 + total) % total],
    images[(active + 1) % total],
  ].filter(Boolean) as string[];

  for (const src of neighbors) {
    if (isInlineImageSrc(src)) continue;
    const img = new window.Image();
    img.decoding = "async";
    img.src = src;
  }
}

export function PropertyGallery({
  images,
  title,
  youtubeVideoId,
}: {
  images: string[];
  title: string;
  /** When set, the video tour is the last slide, after the photos. */
  youtubeVideoId?: string;
}) {
  const hasVideo = isYouTubeVideoId(youtubeVideoId);
  /** Index over all slides (photos, then the video last). */
  const [slide, setSlide] = useState(0);
  /** Lightbox is photos only; this indexes `images`. */
  const [active, setActive] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxLoading, setLightboxLoading] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);
  const total = images.length;
  const slideCount = total + (hasVideo ? 1 : 0);

  function go(delta: number) {
    if (total < 2) return;
    setActive((current) => (current + delta + total) % total);
  }

  function goSlide(delta: number) {
    if (slideCount < 2) return;
    setSlide((current) => (current + delta + slideCount) % slideCount);
  }

  function openLightbox(imageIndex: number) {
    setActive(imageIndex);
    setLightboxOpen(true);
  }

  function scrollStrip(direction: 1 | -1) {
    const el = stripRef.current;
    if (!el) return;
    const amount = Math.max(el.clientWidth * 0.85, 180);
    el.scrollBy({ left: direction * amount, behavior: "smooth" });
  }

  useEffect(() => {
    if (!lightboxOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "ArrowLeft") go(-1);
      if (event.key === "ArrowRight") go(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen, total, active]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!lightboxOpen) {
      setLightboxLoading(false);
      return;
    }
    setLightboxLoading(true);
    preloadAdjacentImages(images, active);
    // Cached images may not fire onLoad reliably; clear spinner as a safety net.
    const safety = window.setTimeout(() => setLightboxLoading(false), 4_000);
    return () => window.clearTimeout(safety);
  }, [lightboxOpen, active, images]);

  const adjacentForOptimizer = useMemo(() => {
    if (!lightboxOpen || total < 2) return [] as string[];
    const prev = images[(active - 1 + total) % total];
    const next = images[(active + 1) % total];
    return [prev, next].filter(
      (src): src is string => Boolean(src) && src !== images[active] && !isInlineImageSrc(src),
    );
  }, [lightboxOpen, active, images, total]);

  if (slideCount === 0) {
    return (
      <div className="flex aspect-[16/10] items-center justify-center bg-cream text-sm text-muted-foreground">
        No photos
      </div>
    );
  }

  const current = images[active] ?? images[0] ?? "";
  const showingVideo = hasVideo && slide === total;
  const slideImageIndex = slide;

  return (
    <div className="space-y-3">
      <div className="relative aspect-[16/10] overflow-hidden bg-cream">
        {showingVideo ? (
          <PropertyVideoSlide youtubeVideoId={youtubeVideoId} />
        ) : (
          <button
            type="button"
            className="absolute inset-0 block h-full w-full cursor-zoom-in"
            onClick={() => openLightbox(slideImageIndex)}
            aria-label={`View full size photo of ${title}`}
          >
            <GalleryImage
              src={images[slideImageIndex] ?? images[0]!}
              alt={title}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 70vw"
            />
          </button>
        )}

        {slideCount > 1 ? (
          <>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                goSlide(-1);
              }}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-forest/75 text-ivory shadow-md backdrop-blur-sm transition hover:bg-forest"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                goSlide(1);
              }}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-forest/75 text-ivory shadow-md backdrop-blur-sm transition hover:bg-forest"
            >
              <ChevronRight className="h-5 w-5" strokeWidth={1.75} />
            </button>
            <span className="pointer-events-none absolute bottom-3 right-3 z-10 rounded-full bg-forest/70 px-2.5 py-1 text-[10px] font-medium tracking-wide text-ivory backdrop-blur-sm">
              {slide + 1} / {slideCount}
            </span>
          </>
        ) : null}
      </div>

      {slideCount > 1 ? (
        <div className="group relative">
          <button
            type="button"
            onClick={() => scrollStrip(-1)}
            aria-label="Scroll photos left"
            className="absolute left-0 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-forest/80 text-ivory shadow-md transition hover:bg-forest md:opacity-0 md:group-hover:opacity-100"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => scrollStrip(1)}
            aria-label="Scroll photos right"
            className="absolute right-0 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-forest/80 text-ivory shadow-md transition hover:bg-forest md:opacity-0 md:group-hover:opacity-100"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <div
            ref={stripRef}
            className="flex snap-x snap-mandatory gap-2 overflow-x-auto scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            style={{ WebkitOverflowScrolling: "touch" }}
          >
            {images.map((image, index) => (
              <button
                key={`${index}-${image.slice(0, 24)}`}
                type="button"
                onClick={() => {
                  setSlide(index);
                  openLightbox(index);
                }}
                className={cn(
                  "relative aspect-[4/3] w-[calc((100%-0.5rem*5)/6)] min-w-[4.75rem] shrink-0 snap-start overflow-hidden sm:min-w-[5.5rem]",
                  slideImageIndex === index ? "ring-1 ring-gold" : "opacity-70 hover:opacity-100",
                )}
                aria-label={`Open photo ${index + 1}`}
              >
                <GalleryImage src={image} alt={`${title} photo ${index + 1}`} fill sizes="120px" />
              </button>
            ))}
            {hasVideo ? (
              <button
                type="button"
                onClick={() => setSlide(total)}
                className={cn(
                  "relative aspect-[4/3] w-[calc((100%-0.5rem*5)/6)] min-w-[4.75rem] shrink-0 snap-start overflow-hidden bg-forest sm:min-w-[5.5rem]",
                  showingVideo ? "ring-1 ring-gold" : "opacity-70 hover:opacity-100",
                )}
                aria-label="Play video tour"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- YouTube thumbnail, not a listing photo */}
                <img
                  src={getThumbnailUrl(youtubeVideoId)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <span className="absolute inset-0 flex items-center justify-center bg-forest/30">
                  <Play className="h-5 w-5 fill-ivory text-ivory" aria-hidden />
                </span>
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <DialogPrimitive.Root
        open={lightboxOpen}
        onOpenChange={(open) => {
          setLightboxOpen(open);
          // Keep the main frame on the photo the viewer ended on.
          if (!open) setSlide(active);
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/90 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
          <DialogPrimitive.Content
            className="fixed left-1/2 top-1/2 z-50 flex h-[95vh] w-[95vw] max-w-none -translate-x-1/2 -translate-y-1/2 flex-col outline-none sm:h-[90vh] sm:w-[90vw]"
            onOpenAutoFocus={(event) => event.preventDefault()}
            aria-describedby={undefined}
          >
            <DialogPrimitive.Title className="sr-only">{title} photo gallery</DialogPrimitive.Title>
            <DialogPrimitive.Close
              className="absolute right-2 top-2 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/75 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:right-3 sm:top-3"
              aria-label="Close photo viewer"
            >
              <X className="h-5 w-5" />
            </DialogPrimitive.Close>

            <div className="relative flex h-full w-full items-center justify-center">
              {lightboxLoading ? (
                <div
                  className="absolute inset-0 z-10 flex items-center justify-center"
                  aria-hidden
                >
                  <div className="flex flex-col items-center gap-3">
                    <div className="h-[40vh] w-[70vw] max-w-3xl animate-pulse rounded-md bg-white/10 sm:h-[50vh] sm:w-[55vw]" />
                    <Loader2 className="h-6 w-6 animate-spin text-white/80" />
                  </div>
                </div>
              ) : null}

              {/* Fill the lightbox frame; object-contain keeps landscape + portrait aspect ratios. */}
              <div
                className={cn(
                  "relative h-full w-full transition-opacity duration-200",
                  lightboxLoading ? "opacity-0" : "opacity-100",
                )}
              >
                {isInlineImageSrc(current) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={current}
                    src={current}
                    alt={title}
                    className="absolute inset-0 h-full w-full object-contain"
                    onLoad={() => setLightboxLoading(false)}
                  />
                ) : (
                  <Image
                    key={current}
                    src={current}
                    alt={title}
                    fill
                    sizes="(max-width: 640px) 95vw, 90vw"
                    quality={90}
                    priority
                    className="object-contain"
                    onLoad={() => setLightboxLoading(false)}
                  />
                )}
              </div>

              {/* Warm Next.js optimizer cache for neighbors (same sizes as lightbox). */}
              {adjacentForOptimizer.map((src) => (
                <Image
                  key={`preload-${src.slice(0, 48)}`}
                  src={src}
                  alt=""
                  width={2400}
                  height={1800}
                  sizes="(max-width: 640px) 95vw, 90vw"
                  quality={90}
                  className="pointer-events-none fixed left-[-9999px] top-0 h-px w-px opacity-0"
                  aria-hidden
                />
              ))}

              {title ? (
                <p className="pointer-events-none absolute bottom-14 left-1/2 z-10 max-w-[90%] -translate-x-1/2 truncate rounded-full bg-black/55 px-4 py-1.5 text-center text-xs font-medium tracking-wide text-white sm:bottom-16 sm:text-sm">
                  {title}
                </p>
              ) : null}

              {total > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() => go(-1)}
                    aria-label="Previous photo"
                    className="absolute left-1 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/75 sm:left-3 sm:h-12 sm:w-12"
                  >
                    <ChevronLeft className="h-6 w-6" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => go(1)}
                    aria-label="Next photo"
                    className="absolute right-1 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/75 sm:right-3 sm:h-12 sm:w-12"
                  >
                    <ChevronRight className="h-6 w-6" strokeWidth={1.75} />
                  </button>
                  <span className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-xs text-white sm:bottom-4">
                    {active + 1} / {total}
                  </span>
                </>
              ) : null}
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
