"use client";

import { useState } from "react";
import Link from "next/link";
import { BadgeCheck, MoreHorizontal, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDeleteButton } from "@/components/admin/confirm-delete-button";
import { PropertySoldButton } from "@/components/admin/property-sold-button";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMockStore } from "@/lib/mock-store-context";
import { isSoldProperty, soldLabel } from "@/lib/property-status";
import type { Property } from "@/lib/types";

const ITEM_CLASS = "cursor-pointer rounded-lg px-3 py-2 focus:bg-cream focus:text-forest";

/** "⋯" menu on an admin property row: Edit, Mark sold / available, Delete. */
export function PropertyRowMenu({ property }: { property: Property }) {
  const { deleteProperty } = useMockStore();
  const [soldOpen, setSoldOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const sold = isSoldProperty(property);
  // Only live or sold listings can be marked sold / available.
  const canToggleSold = sold || property.status === "PUBLISHED" || property.status === "RESERVED";

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-xl text-forest/70 hover:bg-forest/[0.06] hover:text-forest"
            aria-label={`Actions for ${property.title}`}
          >
            <MoreHorizontal className="h-5 w-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-48 rounded-xl border-forest/10 bg-ivory p-1.5 shadow-[0_20px_40px_-20px_rgba(8,43,29,0.35)]"
        >
          <DropdownMenuItem asChild className={ITEM_CLASS}>
            <Link href={`/admin/properties/add?edit=${property.id}`}>
              <Pencil /> Edit
            </Link>
          </DropdownMenuItem>
          {canToggleSold ? (
            <DropdownMenuItem className={ITEM_CLASS} onSelect={() => setSoldOpen(true)}>
              {sold ? (
                <>
                  <RotateCcw /> Mark available
                </>
              ) : (
                <>
                  <BadgeCheck /> Mark as {soldLabel(property).toLowerCase()}
                </>
              )}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator className="bg-forest/10" />
          <DropdownMenuItem
            className={`${ITEM_CLASS} text-destructive focus:bg-destructive/10 focus:text-destructive`}
            onSelect={() => setDeleteOpen(true)}
          >
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {canToggleSold ? (
        <PropertySoldButton property={property} open={soldOpen} onOpenChange={setSoldOpen} />
      ) : null}
      <ConfirmDeleteButton
        label={property.title}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onConfirm={async () => {
          await deleteProperty(property.id);
          toast.success(`Deleted “${property.title}”.`);
        }}
      />
    </>
  );
}
