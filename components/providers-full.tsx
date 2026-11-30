"use client";

import { useContext, useEffect, useLayoutEffect, type ContextType } from "react";
import { toast } from "sonner";
import { AdminAuthProvider } from "@/lib/admin-auth";
import { AdminAuthContext } from "@/lib/admin-auth-context";
import { FavoritesProvider } from "@/lib/favorites-context";
import { FavoritesContext } from "@/lib/favorites-hook";
import { MockAuthProvider } from "@/lib/mock-auth";
import { MockAuthContext } from "@/lib/mock-auth-context";
import { MockStoreProvider } from "@/lib/mock-store";
import { MockStoreContext } from "@/lib/mock-store-context";
import { TeamStoreProvider } from "@/lib/team-store";
import { TeamStoreContext } from "@/lib/team-store-context";
import { SaveIntentHandler } from "@/components/properties/save-intent-handler";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

/** Context values the Firebase stack produces; `Providers` re-provides them above the page. */
export type DeferredContextValues = {
  auth: ContextType<typeof MockAuthContext>;
  admin: ContextType<typeof AdminAuthContext>;
  store: ContextType<typeof MockStoreContext>;
  team: ContextType<typeof TeamStoreContext>;
  favorites: ContextType<typeof FavoritesContext>;
};

function DismissStaleToasts() {
  useEffect(() => {
    toast.dismiss();
  }, []);
  return null;
}

/** Hands every context value up to `Providers` before paint, so the page never sees a stale frame. */
function PublishContexts({ onValues }: { onValues: (values: DeferredContextValues) => void }) {
  const auth = useContext(MockAuthContext);
  const admin = useContext(AdminAuthContext);
  const store = useContext(MockStoreContext);
  const team = useContext(TeamStoreContext);
  const favorites = useContext(FavoritesContext);
  useLayoutEffect(() => {
    onValues({ auth, admin, store, team, favorites });
  }, [auth, admin, store, team, favorites, onValues]);
  return null;
}

/**
 * Full Firebase / marketplace stack — loaded after first paint.
 * Rendered beside the page, not around it: wrapping the page would change the tree above it
 * and make React remount the whole page (repainting the hero) the moment this loads.
 */
export function ProvidersFull({ onValues }: { onValues: (values: DeferredContextValues) => void }) {
  return (
    <MockAuthProvider>
      <AdminAuthProvider>
        <MockStoreProvider>
          <TeamStoreProvider>
            <FavoritesProvider>
              <TooltipProvider delayDuration={200}>
                <DismissStaleToasts />
                <PublishContexts onValues={onValues} />
                <SaveIntentHandler />
                <Toaster />
              </TooltipProvider>
            </FavoritesProvider>
          </TeamStoreProvider>
        </MockStoreProvider>
      </AdminAuthProvider>
    </MockAuthProvider>
  );
}
