"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { PhoneCall, X } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { IntentLink } from "@/components/ui/intent-link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMockAuth } from "@/lib/mock-auth-context";
import { useAdminAuth } from "@/lib/admin-auth-context";
import { useMockStore } from "@/lib/mock-store-context";
import {
  LISTINGS_VIEWED_EVENT,
  ensureListingsViewedBaseline,
  getListingsLastViewedAt,
  propertyHasUnreadStatusChange,
} from "@/lib/listings-notifications";
import {
  DEALER_ACCOUNT_VIEWED_EVENT,
  dealerHasUnreadStatusChange,
  ensureDealerAccountViewedBaseline,
  getDealerAccountLastViewedAt,
} from "@/lib/dealer-notifications";
import { cn, isHomePathname } from "@/lib/utils";
import { displayUserEmail } from "@/lib/user-display";
import { preloadGoogleMaps } from "@/lib/map";
import { isIndividualRole } from "@/lib/user-role";

const publicLinks = [
  { href: "/properties?intent=buy", label: "Properties" },
  { href: "/map?intent=buy", label: "Map" },
  { href: "/about", label: "About" },
  { href: "/team", label: "Team" },
  { href: "/contact", label: "Contact" },
] as const;

const phoneDisplay = "+92 300 1713811";
const phoneHref = "tel:+923001713811";

const ease = [0.22, 1, 0.36, 1] as const;

export function Navbar() {
  const pathname = usePathname();
  const { user, logout: marketplaceLogout } = useMockAuth();
  const { admin, isAuthenticated: isAdminSession, logout: adminLogout } = useAdminAuth();
  const { properties, getDeveloperForUser } = useMockStore();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [viewedTick, setViewedTick] = useState(0);
  const menuId = useId();

  /**
   * Public navbar identity for the current browser only:
   * - Marketplace buyers/sellers → MockAuth `user` (admins are intentionally not stored there).
   * - Admin browsing the public site in their own browser → AdminAuth session.
   * Guests / incognito never have AdminAuth localStorage, so they always see Sign In.
   */
  const marketplaceSignedIn = Boolean(user) && user!.role !== "ADMIN";
  const adminSignedIn = isAdminSession && Boolean(admin);
  const signedIn = marketplaceSignedIn || adminSignedIn;
  const showSignIn = !signedIn;

  const sessionName = marketplaceSignedIn
    ? user!.fullName
    : adminSignedIn
      ? admin!.fullName
      : "";
  const sessionEmail = marketplaceSignedIn
    ? user!.email
    : adminSignedIn
      ? admin!.email
      : "";
  const sessionPhone = marketplaceSignedIn ? user!.phone : undefined;

  const listPropertyHref = marketplaceSignedIn
    ? user!.role === "DEALER"
      ? "/dealer/add-property"
      : "/owner/add-property"
    : adminSignedIn
      ? "/admin/properties/add"
      : `/login?returnTo=${encodeURIComponent("/owner/add-property")}`;

  function handleSignOut() {
    if (adminSignedIn) adminLogout();
    if (marketplaceSignedIn) marketplaceLogout();
  }

  useEffect(() => {
    const onViewed = () => setViewedTick((tick) => tick + 1);
    window.addEventListener(LISTINGS_VIEWED_EVENT, onViewed);
    window.addEventListener(DEALER_ACCOUNT_VIEWED_EVENT, onViewed);
    return () => {
      window.removeEventListener(LISTINGS_VIEWED_EVENT, onViewed);
      window.removeEventListener(DEALER_ACCOUNT_VIEWED_EVENT, onViewed);
    };
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    ensureListingsViewedBaseline(user.id);
    if (user.role === "DEALER") ensureDealerAccountViewedBaseline(user.id);
    setViewedTick((tick) => tick + 1);
  }, [user?.id, user?.role]);

  const hasListingUpdates = useMemo(() => {
    if (!user || user.role === "ADMIN") return false;
    const developer = getDeveloperForUser(user.id);
    const mine = properties.filter(
      (property) =>
        property.ownerUserId === user.id ||
        (developer && property.developerId === developer.id),
    );
    const lastViewed = getListingsLastViewedAt(user.id);
    void viewedTick;
    return mine.some((property) => propertyHasUnreadStatusChange(property, lastViewed));
  }, [user, properties, getDeveloperForUser, viewedTick]);

  const hasDealerAccountUpdates = useMemo(() => {
    if (!user || user.role !== "DEALER") return false;
    const developer = getDeveloperForUser(user.id);
    const lastViewed = getDealerAccountLastViewedAt(user.id);
    void viewedTick;
    return dealerHasUnreadStatusChange(developer, lastViewed);
  }, [user, getDeveloperForUser, viewedTick]);

  const hasDeskUpdates = hasListingUpdates || hasDealerAccountUpdates;

  const isHome = isHomePathname(pathname);
  const overHero = isHome && !scrolled;

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        // Hysteresis stops flicker when scroll sits near the threshold
        setScrolled((prev) => {
          if (prev) return y > 8;
          return y > 40;
        });
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const initials = sessionName
    ? sessionName
        .split(" ")
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "";

  const accountLinks = signedIn
    ? adminSignedIn && !marketplaceSignedIn
      ? [
          { href: "/saved", label: "Saved Residences" },
          { href: "/owner", label: "My Listings" },
          { href: "/admin", label: "Admin" },
          { href: "/account", label: "Account Settings" },
        ]
      : user
        ? [
            { href: "/saved", label: "Saved Residences" },
            ...(isIndividualRole(user.role)
              ? [
                  { href: "/owner", label: "My Listings" },
                  { href: "/owner/add-property", label: "Add Property" },
                ]
              : user.role === "DEALER"
                ? [
                    { href: "/dealer", label: "My Listings" },
                    { href: "/dealer/add-property", label: "Add Property" },
                    { href: "/dealer?tab=settings", label: "Settings" },
                  ]
                : user.role === "SALES_REP"
                  ? [{ href: "/sales", label: "Pipeline" }]
                  : [
                      { href: "/owner", label: "My Listings" },
                      { href: "/owner/add-property", label: "Add Property" },
                    ]),
            { href: "/account", label: "Account Settings" },
          ]
        : []
    : [];

  return (
    <>
      <header
        className={cn(
          // Fixed (not sticky): body scroll-lock from Radix Select unsticks sticky headers
          "fixed inset-x-0 top-0 z-50 w-full overflow-visible",
          // Fixed height on every page - never animate height (that causes navbar shiver)
          "h-16 md:h-[96px] xl:h-[108px]",
          overHero
            ? "border-b border-white/10 bg-gradient-to-b from-[#082B1D]/70 to-transparent transition-[background-color,border-color,box-shadow] duration-300 ease-out"
            : "border-b border-[#082B1D]/10 bg-[#FBFAF6] shadow-[0_8px_30px_-18px_rgba(8,43,29,0.35)] transition-[background-color,border-color,box-shadow] duration-300 ease-out",
        )}
      >
        <div className="relative mx-auto grid h-full max-w-[1360px] grid-cols-[1fr_auto] items-center gap-3 overflow-visible px-5 sm:px-8 xl:grid-cols-[auto_minmax(0,1fr)_auto] xl:gap-4 xl:px-10">
          {/* Brand */}
          <Link
            href="/"
            aria-label="Bharwana Estates home"
            className="group z-10 flex shrink-0 items-center gap-3.5 justify-self-start transition-transform duration-300 hover:-translate-y-px"
          >
            <span
              className={cn(
                // Layout slot stays within navbar height; crest scales up from md.
                "relative flex h-10 w-10 shrink-0 items-center justify-center md:h-14 md:w-14",
                "after:absolute after:inset-[-4px] after:rounded-full after:border after:border-[#B89545]/0 after:transition-colors after:duration-300 group-hover:after:border-[#B89545]/45 md:after:inset-[-6px]",
              )}
            >
              <Image
                src="/logo.webp"
                alt=""
                width={96}
                height={96}
                className="relative z-10 h-12 w-12 max-w-none object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.25)] transition-transform duration-500 group-hover:scale-[1.04] md:h-[4.75rem] md:w-[4.75rem] xl:h-[5.5rem] xl:w-[5.5rem]"
                priority
              />
            </span>
            <span
              className={cn(
                "hidden font-display text-[14px] font-bold uppercase leading-none tracking-[0.32em] transition-colors duration-300 sm:block",
                overHero ? "text-[#F5F1E8]" : "text-[#06291C]",
              )}
            >
              Bharwana{" "}
              <span
                className={cn(
                  "mt-1.5 block font-medium tracking-[0.36em] transition-colors duration-300",
                  overHero ? "text-[#F5F1E8]/90" : "text-[#06291C]/90",
                )}
              >
                Estates
              </span>
            </span>
          </Link>

          {/* Primary nav - middle column (not absolute, so it can't overlap actions) */}
          <nav
            aria-label="Primary"
            className="hidden min-w-0 items-center justify-center gap-0.5 xl:flex"
          >
            {publicLinks.map((link) => {
              const linkPath = link.href.split("?")[0];
              const active = pathname === linkPath || pathname.startsWith(`${linkPath}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onMouseEnter={() => {
                    if (!link.href.startsWith("/map")) return;
                    void preloadGoogleMaps();
                    void import("@/components/map/map-view");
                  }}
                  className={cn(
                    "group relative shrink-0 px-3 py-2.5 text-[14px] font-bold uppercase tracking-[0.14em] transition-colors duration-300 2xl:px-4 2xl:text-[15px] 2xl:tracking-[0.16em]",
                    overHero
                      ? active
                        ? "text-[#F5F1E8]"
                        : "text-[#F5F1E8]/95 hover:text-[#F5F1E8]"
                      : active
                        ? "text-[#06291C]"
                        : "text-[#06291C] hover:text-[#082B1D]",
                  )}
                >
                  {link.label}
                  <span
                    className={cn(
                      "absolute bottom-1 left-1/2 h-px -translate-x-1/2 bg-[#B89545] transition-all duration-300 ease-out",
                      active
                        ? "w-5 opacity-100"
                        : "w-0 opacity-0 group-hover:w-5 group-hover:opacity-100",
                    )}
                  />
                </Link>
              );
            })}
          </nav>

          {/* Actions - pinned to the right */}
          <div className="z-10 col-start-2 hidden shrink-0 items-center justify-self-end gap-2 xl:col-start-auto xl:flex xl:gap-3">
            <IntentLink
              href={listPropertyHref}
              className={cn(
                "group relative inline-flex items-center overflow-hidden rounded-xl bg-[#B89545] px-3.5 py-3 text-[11px] font-bold uppercase tracking-[0.12em] text-[#082B1D] 2xl:px-4 2xl:py-3.5 2xl:text-[12px] 2xl:tracking-[0.14em]",
                "shadow-[0_10px_24px_-12px_rgba(184,149,69,0.85)] transition-[transform,background-color,box-shadow] duration-300",
                "hover:-translate-y-px hover:bg-[#c4a455] hover:shadow-[0_14px_28px_-12px_rgba(184,149,69,0.95)]",
                "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#082B1D]",
              )}
            >
              <span className="relative z-10 whitespace-nowrap">List your property</span>
              <span className="pointer-events-none absolute inset-0 translate-x-[-120%] bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-[120%]" />
            </IntentLink>

            <div
              className={cn(
                "mx-0.5 hidden h-8 w-px shrink-0 2xl:block",
                overHero ? "bg-[#F5F1E8]/25" : "bg-[#082B1D]/15",
              )}
              aria-hidden
            />

            <a
              href={phoneHref}
              aria-label={`Call us ${phoneDisplay}`}
              className={cn(
                "group flex shrink-0 items-center gap-2 transition-colors duration-300 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#B89545] 2xl:gap-3",
                overHero
                  ? "text-[#F5F1E8] hover:text-[#B89545]"
                  : "text-[#082B1D] hover:text-[#B89545]",
              )}
            >
              <span
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-xl border transition-colors duration-300",
                  overHero
                    ? "border-[#F5F1E8]/35 bg-[#F5F1E8]/10 group-hover:border-[#B89545]/60"
                    : "border-[#082B1D]/20 bg-[#082B1D]/[0.04] group-hover:border-[#B89545]/50",
                )}
              >
                <PhoneCall className="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:-translate-y-px" strokeWidth={1.5} />
              </span>
              <span className="hidden flex-col leading-tight 2xl:flex">
                <span
                  className={cn(
                    "text-[9px] font-semibold uppercase tracking-[0.22em]",
                    overHero ? "text-[#F5F1E8]/85" : "text-[#06291C]/80",
                  )}
                >
                  Call us
                </span>
                <span className="text-[13px] font-bold tracking-[0.03em]">{phoneDisplay}</span>
              </span>
            </a>

            {showSignIn ? (
              <IntentLink
                href="/login"
                aria-label="Sign in"
                className={cn(
                  "inline-flex shrink-0 items-center justify-center rounded-xl border px-3.5 py-3 text-[10px] font-semibold uppercase tracking-[0.14em] transition-all duration-300 2xl:px-4 2xl:text-[11px] 2xl:tracking-[0.16em]",
                  "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#B89545]",
                  overHero
                    ? "border-[#B89545] bg-[#B89545]/20 text-[#F5F1E8] hover:bg-[#B89545]/30"
                    : "border-[#B89545] bg-[#B89545]/10 text-[#06291C] hover:bg-[#B89545]/20",
                )}
              >
                Sign in
              </IntentLink>
            ) : null}

            {signedIn ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="Account menu"
                    className={cn(
                      "relative flex h-11 w-11 items-center justify-center rounded-full border text-[12px] font-bold tracking-[0.1em] transition-all duration-300",
                      "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#B89545]",
                      overHero
                        ? "border-[#B89545]/80 bg-[#082B1D]/60 text-[#B89545] hover:border-[#B89545] hover:shadow-[0_0_0_3px_rgba(184,149,69,0.2)]"
                        : "border-[#B89545] bg-[#082B1D] text-[#B89545] hover:bg-[#103A2A] hover:shadow-[0_0_0_3px_rgba(184,149,69,0.18)]",
                    )}
                  >
                    {initials}
                    {hasDeskUpdates ? (
                      <span
                        className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-destructive ring-2 ring-[#FBFAF6]"
                        aria-hidden
                      />
                    ) : null}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60 rounded-xl border-forest/10 bg-ivory p-1.5 shadow-[0_20px_40px_-20px_rgba(8,43,29,0.35)]">
                  <DropdownMenuLabel className="px-3 py-2.5 font-normal">
                    <p className="font-serif text-lg text-forest">{sessionName}</p>
                    {displayUserEmail(sessionEmail) ? (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {displayUserEmail(sessionEmail)}
                      </p>
                    ) : sessionPhone ? (
                      <p className="mt-0.5 text-xs text-muted-foreground">{sessionPhone}</p>
                    ) : null}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="bg-forest/10" />
                  {accountLinks.map((link) => (
                    <DropdownMenuItem key={link.href} asChild className="cursor-pointer rounded-lg focus:bg-cream focus:text-forest">
                      <Link href={link.href} className="flex w-full items-center justify-between gap-2">
                        <span>{link.label}</span>
                        {hasDeskUpdates && link.label === "My Listings" ? (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-destructive" aria-label="Listing updates" />
                        ) : null}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator className="bg-forest/10" />
                  <DropdownMenuItem
                    onClick={handleSignOut}
                    className="cursor-pointer rounded-lg text-destructive focus:bg-cream focus:text-destructive"
                  >
                    Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>

          {/* Mobile / tablet controls - used until xl where full desktop bar fits */}
          <div className="z-10 col-start-2 flex items-center justify-self-end gap-2 sm:gap-3 xl:hidden">
            <a
              href={phoneHref}
              aria-label={`Call ${phoneDisplay}`}
              className={cn(
                "inline-flex h-10 w-10 items-center justify-center transition-colors duration-300",
                overHero ? "text-[#F5F1E8] hover:text-[#B89545]" : "text-[#082B1D] hover:text-[#B89545]",
              )}
            >
              <PhoneCall className="h-5 w-5" strokeWidth={1.5} />
            </a>
            {showSignIn ? (
              <IntentLink
                href="/login"
                aria-label="Sign in"
                className={cn(
                  "inline-flex shrink-0 items-center justify-center rounded-lg border px-2.5 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] transition-all duration-300 sm:px-3 sm:text-[11px] sm:tracking-[0.16em]",
                  overHero
                    ? "border-[#B89545] bg-[#B89545]/20 text-[#F5F1E8] hover:bg-[#B89545]/30"
                    : "border-[#B89545] bg-[#B89545]/10 text-[#06291C] hover:bg-[#B89545]/20",
                )}
              >
                Sign in
              </IntentLink>
            ) : null}
            <button
              type="button"
              aria-expanded={open}
              aria-controls={menuId}
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((value) => !value)}
              className={cn(
                "inline-flex h-10 w-10 flex-col items-center justify-center gap-[5px] transition-colors duration-300 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#B89545]",
                overHero ? "text-[#F5F1E8]" : "text-[#082B1D]",
              )}
            >
              <span className={cn("h-px w-5 bg-current transition-transform duration-300", open && "translate-y-[6px] rotate-45")} />
              <span className={cn("h-px w-5 bg-current transition-opacity duration-300", open && "opacity-0")} />
              <span className={cn("h-px w-5 bg-current transition-transform duration-300", open && "-translate-y-[6px] -rotate-45")} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile full-screen menu */}
      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease }}
            className="fixed inset-0 z-[60] flex flex-col bg-[#082B1D] xl:hidden"
          >
            <div className="mx-auto flex h-16 w-full max-w-[1360px] items-center justify-between px-5 sm:px-8 md:h-[96px]">
              <Link href="/" aria-label="Bharwana Estates home" onClick={() => setOpen(false)} className="flex items-center gap-3">
                <Image
                  src="/logo.webp"
                  alt=""
                  width={72}
                  height={72}
                  className="h-12 w-12 object-contain md:h-[4.25rem] md:w-[4.25rem]"
                />
                <span className="font-display text-[14px] uppercase tracking-[0.32em] text-[#F5F1E8]">
                  Bharwana
                </span>
              </Link>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center text-[#F5F1E8] transition-colors hover:text-[#B89545] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#B89545]"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>

            <nav aria-label="Mobile" className="mx-auto flex w-full max-w-[1360px] flex-1 flex-col justify-center px-5 sm:px-8">
              <ul className="space-y-1">
                {publicLinks.map((link, index) => {
                  const linkPath = link.href.split("?")[0];
                  const active = pathname === linkPath || pathname.startsWith(`${linkPath}/`);
                  return (
                    <motion.li
                      key={link.href}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.4, delay: 0.06 * index, ease }}
                    >
                      <Link
                        href={link.href}
                        onClick={() => setOpen(false)}
                        onTouchStart={() => {
                          if (!link.href.startsWith("/map")) return;
                          void preloadGoogleMaps();
                          void import("@/components/map/map-view");
                        }}
                        className={cn(
                          "block py-2 font-serif text-[2rem] font-bold leading-tight tracking-tight text-[#F5F1E8] transition-colors hover:text-[#B89545] sm:text-[2.5rem]",
                          active && "text-[#B89545]",
                        )}
                      >
                        {link.label}
                      </Link>
                    </motion.li>
                  );
                })}

                {signedIn &&
                  accountLinks.map((link, index) => (
                  <motion.li
                    key={link.href}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.06 * (publicLinks.length + index), ease }}
                  >
                    <Link
                      href={link.href}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 py-2 font-serif text-[1.75rem] leading-tight tracking-tight text-[#F5F1E8]/80 transition-colors hover:text-[#B89545] sm:text-[2rem]"
                    >
                      {link.label}
                      {hasDeskUpdates && link.label === "My Listings" ? (
                        <span className="mt-1 h-2 w-2 rounded-full bg-destructive" aria-hidden />
                      ) : null}
                    </Link>
                  </motion.li>
                ))}
              </ul>
            </nav>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.32, ease }}
              className="mx-auto w-full max-w-[1360px] space-y-5 px-5 pb-10 pt-4 sm:px-8"
            >
              <IntentLink
                href={listPropertyHref}
                onClick={() => setOpen(false)}
                className="flex w-full items-center justify-center rounded-xl bg-[#B89545] px-6 py-4 text-[12px] font-medium uppercase tracking-[0.16em] text-[#082B1D] transition-colors hover:bg-[#a8843c]"
              >
                List your property
              </IntentLink>

              <a
                href={phoneHref}
                onClick={() => setOpen(false)}
                className="flex items-center justify-center gap-2.5 text-[#F5F1E8]/80 transition-colors hover:text-[#B89545]"
              >
                <PhoneCall className="h-4 w-4" strokeWidth={1.5} />
                <span className="text-[13px] tracking-[0.04em]">Call {phoneDisplay}</span>
              </a>

              {showSignIn ? (
                <IntentLink
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="flex w-full items-center justify-center border border-[#F5F1E8]/35 px-6 py-3.5 text-[12px] font-medium uppercase tracking-[0.16em] text-[#F5F1E8] transition-colors hover:border-[#B89545] hover:text-[#B89545]"
                >
                  Sign in
                </IntentLink>
              ) : null}

              {signedIn ? (
                <button
                  type="button"
                  onClick={() => {
                    handleSignOut();
                    setOpen(false);
                  }}
                  className="mx-auto block text-[11px] uppercase tracking-[0.18em] text-[#F5F1E8]/50 transition-colors hover:text-[#F5F1E8]"
                >
                  Sign out · {sessionName.split(" ")[0] || "Account"}
                </button>
              ) : null}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
