"use client";

import { useState } from "react";
import { BadgeCheck, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useAdminAuth } from "@/lib/admin-auth-context";
import { useMockStore } from "@/lib/mock-store-context";
import { buildStatusChangePatch, isSoldProperty, soldLabel } from "@/lib/property-status";
import { truncateText } from "@/lib/truncate";
import type { Property } from "@/lib/types";

/**
 * Marks a live listing as Sold (Rented for rentals), or puts a sold one back on sale.
 * Sold listings stay on the public site with a Sold tag; only live or sold listings get the button.
 */
export function PropertySoldButton({
  property,
  size = "sm",
  className,
  open,
  onOpenChange,
}: {
  property: Property;
  size?: "sm" | "default";
  className?: string;
  /** Controlled mode: no button is rendered; the caller (e.g. a menu item) opens the dialog. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const controlled = open !== undefined;
  const { admin } = useAdminAuth();
  const { updateProperty } = useMockStore();
  const [pending, setPending] = useState(false);

  const sold = isSoldProperty(property);
  const live = property.status === "PUBLISHED" || property.status === "RESERVED";
  if (!sold && !live) return null;

  const word = soldLabel(property);
  const title = truncateText(property.title, 72);

  async function apply() {
    setPending(true);
    try {
      await updateProperty(
        property.id,
        buildStatusChangePatch(property, {
          status: sold ? "PUBLISHED" : "SOLD",
          by: admin?.fullName ?? admin?.email ?? "Admin",
          clearRejectionReason: true,
        }),
      );
      toast.success(sold ? `“${title}” is available again.` : `“${title}” marked as ${word.toLowerCase()}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update this listing.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AlertDialog {...(controlled ? { open, onOpenChange } : {})}>
      {controlled ? null : (
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant={sold ? "outline" : "default"}
          size={size}
          disabled={pending}
          className={className}
        >
          {sold ? (
            <>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Mark available
            </>
          ) : (
            <>
              <BadgeCheck className="mr-1.5 h-3.5 w-3.5" /> Mark {word.toLowerCase()}
            </>
          )}
        </Button>
      </AlertDialogTrigger>
      )}
      <AlertDialogContent className="bg-ivory">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-serif text-2xl">
            {sold ? "Put back on the market?" : `Mark as ${word.toLowerCase()}?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {sold
              ? `“${title}” will show as available on the website again.`
              : `“${title}” stays on the website with a “${word}” tag, and buyers can no longer send an inquiry for it. You can undo this any time.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={() => void apply()}>
            {sold ? "Mark available" : `Mark ${word.toLowerCase()}`}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
