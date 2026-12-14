"use client";

import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import { PageBootSpinner } from "@/components/layout/page-boot-spinner";
import type { DeferredContextValues } from "@/components/providers-full";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AdminAuthContext } from "@/lib/admin-auth-context";
import { FavoritesContext } from "@/lib/favorites-hook";
import { onFirstEngagement } from "@/lib/first-engagement";
import { MockAuthContext } from "@/lib/mock-auth-context";
import { MockStoreContext } from "@/lib/mock-store-context";
import { TeamStoreContext } from "@/lib/team-store-context";
import { isHomePathname } from "@/lib/utils";

type FullProviders = ComponentType<{ onValues: (values: DeferredContextValues) => void }>;

/** Guests get the Firebase stack on first input; this long after load if they never touch the page. */
const GUEST_BOOT_FALLBACK_MS = 10_000;

/**
 * Keep Firebase out of the homepage first paint.
 * App routes boot the full stack immediately with a branded spinner (no white flash).
 * Marketing pages keep painting content, then load ProvidersFull later.
 */
function shouldDeferProviders(pathname: string | null): boolean {
  if (!pathname || isHomePathname(pathname)) return true;
  // Public listing/SEO HTML must SSR (h1, cards, JSON-LD) — do not replace children with a boot spinner.
  if (pathname.startsWith("/properties")) return true;
  if (pathname.startsWith("/property/")) return true;
  // Map ships SSR listings too; paint it instead of the boot spinner.
  if (pathname.startsWith("/map")) return true;
  if (pathname.startsWith("/seo-landing")) return true;
  if (
    pathname === "/about" ||
    pathname === "/contact" ||
    pathname === "/team" ||
    pathname === "/faq" ||
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname === "/cookies" ||
    pathname === "/disclaimer" ||
    pathname === "/deletion-policy"
  ) {
    return true;
  }
  return false;
}

/**
 * True when this browser may hold a session, saved homes or an OAuth return, so the
 * Firebase stack should boot right away. Keys mirror lib/mock-auth, lib/admin-auth and
 * lib/favorites-context (not imported: those modules pull in Firebase).
 */
function mayHaveSession(): boolean {
  try {
    const localKeys = [
      "bharwana_user_session",
      "bharwana_admin_session_v2",
      "bharwana_saved_properties",
      "bharwana_pending_google_signup",
      "bharwana_pending_register_profile",
    ];
    if (localKeys.some((key) => localStorage.getItem(key) !== null)) return true;
    for (let i = 0; i < sessionStorage.length; i += 1) {
      if (sessionStorage.key(i)?.startsWith("firebase:")) return true;
    }
    return false;
  } catch {
    return true;
  }
}

/** Same element types in every state, so the page under them is never remounted. */
function DeferredContexts({
  values,
  children,
}: {
  values: DeferredContextValues | null;
  children: ReactNode;
}) {
  return (
    <MockAuthContext.Provider value={values?.auth}>
      <AdminAuthContext.Provider value={values?.admin}>
        <MockStoreContext.Provider value={values?.store}>
          <TeamStoreContext.Provider value={values?.team}>
            <FavoritesContext.Provider value={values?.favorites}>{children}</FavoritesContext.Provider>
          </TeamStoreContext.Provider>
        </MockStoreContext.Provider>
      </AdminAuthContext.Provider>
    </MockAuthContext.Provider>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const defer = shouldDeferProviders(pathname);
  const [Full, setFull] = useState<FullProviders | null>(null);
  const [values, setValues] = useState<DeferredContextValues | null>(null);

  useEffect(() => {
    if (Full) return;
    let cancelled = false;

    const load = () => {
      void import("@/components/providers-full")
        .then((mod) => {
          if (!cancelled) setFull(() => mod.ProvidersFull);
        })
        .catch(() => {
          /* keep spinner / shell */
        });
    };

    if (!defer) {
      load();
      return () => {
        cancelled = true;
      };
    }

    if (!mayHaveSession()) {
      const cancel = onFirstEngagement(load, GUEST_BOOT_FALLBACK_MS);
      return () => {
        cancelled = true;
        cancel();
      };
    }

    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(load, { timeout: 1600 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(id);
      };
    }
    const timer = window.setTimeout(load, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [defer, Full]);

  // Memoised so re-renders here (each published value) don't re-render the Firebase stack.
  const fullStack = useMemo(() => (Full ? <Full onValues={setValues} /> : null), [Full]);

  // App routes: spinner until auth/store values arrive (fixes white reload flash).
  const showPage = defer || values !== null;

  return (
    <TooltipProvider delayDuration={200}>
      <DeferredContexts values={values}>
        {showPage ? children : <PageBootSpinner label="Preparing your workspace…" />}
      </DeferredContexts>
      {fullStack}
    </TooltipProvider>
  );
}
