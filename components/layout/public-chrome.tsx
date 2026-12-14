"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { PhoneCall } from "lucide-react";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { WhatsAppFloat } from "@/components/layout/whatsapp-float";
import { IntentLink } from "@/components/ui/intent-link";
import { preloadGoogleMaps } from "@/lib/map";
import { cn, isHomePathname } from "@/lib/utils";

const Navbar = dynamic(
  () => import("@/components/layout/navbar").then((mod) => mod.Navbar),
  {
    ssr: false,
    // Keep the shell on screen while the chunk downloads so the header never blinks out.
    loading: () => <NavbarShell overHero={isHomePathname(window.location.pathname)} />,
  },
);

/** Same links as the full Navbar, so they are in the server HTML before it loads. */
const SHELL_LINKS = [
  { href: "/properties?intent=buy", label: "Properties" },
  { href: "/map?intent=buy", label: "Map" },
  { href: "/about", label: "About" },
  { href: "/team", label: "Team" },
  { href: "/contact", label: "Contact" },
];

const PHONE_DISPLAY = "+92 300 1713811";
const PHONE_HREF = "tel:+923001713811";

/** Lightweight header for first paint — no Firebase / framer-motion. */
function NavbarShell({ overHero }: { overHero: boolean }) {
  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 w-full overflow-visible",
        "h-16 md:h-[96px] xl:h-[108px]",
        overHero
          ? "border-b border-white/10 bg-gradient-to-b from-[#082B1D]/70 to-transparent"
          : "border-b border-[#082B1D]/10 bg-[#FBFAF6] shadow-[0_8px_30px_-18px_rgba(8,43,29,0.35)]",
      )}
    >
      <div className="relative mx-auto grid h-full max-w-[1360px] grid-cols-[1fr_auto] items-center gap-3 px-5 sm:px-8 xl:grid-cols-[auto_minmax(0,1fr)_auto] xl:gap-4 xl:px-10">
        <Link
          href="/"
          aria-label="Bharwana Estates home"
          className="flex shrink-0 items-center gap-3.5"
        >
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center md:h-14 md:w-14">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.webp"
              alt=""
              width={96}
              height={96}
              className="relative z-10 h-12 w-12 max-w-none object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.25)] md:h-[4.75rem] md:w-[4.75rem] xl:h-[5.5rem] xl:w-[5.5rem]"
            />
          </span>
          <span
            className={cn(
              "hidden font-display text-[14px] font-bold uppercase leading-none tracking-[0.32em] sm:block",
              overHero ? "text-[#F5F1E8]" : "text-[#06291C]",
            )}
          >
            Bharwana
            <span className="mt-1.5 block font-medium tracking-[0.36em]">Estates</span>
          </span>
        </Link>
        <nav aria-label="Primary" className="hidden min-w-0 items-center justify-center gap-0.5 xl:flex">
          {SHELL_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "shrink-0 px-3 py-2.5 text-[14px] font-bold uppercase tracking-[0.14em] 2xl:px-4 2xl:text-[15px] 2xl:tracking-[0.16em]",
                overHero ? "text-[#F5F1E8]/95" : "text-[#06291C]",
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <IntentLink
          href="/login"
          className={cn(
            "hidden justify-self-end rounded-xl border px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-[0.12em] xl:inline-flex",
            overHero
              ? "border-white/30 text-[#F5F1E8]"
              : "border-[#082B1D]/20 text-[#082B1D]",
          )}
        >
          Sign In
        </IntentLink>
        {/* Mirrors Navbar's mobile controls so the swap to the full Navbar is invisible. */}
        <div
          className={cn(
            "flex items-center justify-self-end gap-2 sm:gap-3 xl:hidden",
            overHero ? "text-[#F5F1E8]" : "text-[#082B1D]",
          )}
        >
          <a
            href={PHONE_HREF}
            aria-label={`Call ${PHONE_DISPLAY}`}
            className="inline-flex h-10 w-10 items-center justify-center"
          >
            <PhoneCall className="h-5 w-5" strokeWidth={1.5} />
          </a>
          <IntentLink
            href="/login"
            aria-label="Sign in"
            className={cn(
              "inline-flex shrink-0 items-center justify-center rounded-lg border border-[#B89545] px-2.5 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] sm:px-3 sm:text-[11px] sm:tracking-[0.16em]",
              overHero ? "bg-[#B89545]/20 text-[#F5F1E8]" : "bg-[#B89545]/10 text-[#06291C]",
            )}
          >
            Sign in
          </IntentLink>
          <span aria-hidden className="inline-flex h-10 w-10 flex-col items-center justify-center gap-[5px]">
            <span className="h-px w-5 bg-current" />
            <span className="h-px w-5 bg-current" />
            <span className="h-px w-5 bg-current" />
          </span>
        </div>
      </div>
    </header>
  );
}

/** `footer` is rendered on the server by the layout, so its links and address are in the page HTML. */
export function PublicChrome({
  children,
  footer,
}: {
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  const pathname = usePathname();
  const fullBleed = pathname === "/map";
  const overHero = isHomePathname(pathname);
  const [chromeReady, setChromeReady] = useState(false);

  // Warm Maps only on map-adjacent routes — never on the homepage (hurts LCP/TBT).
  useEffect(() => {
    if (pathname !== "/properties" && pathname !== "/map") return;
    const linkApis = document.createElement("link");
    linkApis.rel = "preconnect";
    linkApis.href = "https://maps.googleapis.com";
    const linkStatic = document.createElement("link");
    linkStatic.rel = "preconnect";
    linkStatic.href = "https://maps.gstatic.com";
    linkStatic.crossOrigin = "anonymous";
    document.head.append(linkApis, linkStatic);
    void preloadGoogleMaps();
    return () => {
      linkApis.remove();
      linkStatic.remove();
    };
  }, [pathname]);

  // Mount full Navbar after idle so Firebase/framer stay off the LCP path.
  useEffect(() => {
    let cancelled = false;
    const enable = () => {
      if (!cancelled) setChromeReady(true);
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(enable, { timeout: 1800 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(id);
      };
    }
    const timer = window.setTimeout(enable, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-ivory">
      {chromeReady ? <Navbar /> : <NavbarShell overHero={overHero} />}
      {/* Fixed header is out of flow — reserve height except on home (hero is full-bleed under nav). */}
      {!overHero ? (
        <div className="h-[var(--site-header-height)] shrink-0" aria-hidden />
      ) : null}
      <main className="flex-1">{children}</main>
      {!fullBleed ? footer : null}
      <WhatsAppFloat />
    </div>
  );
}
