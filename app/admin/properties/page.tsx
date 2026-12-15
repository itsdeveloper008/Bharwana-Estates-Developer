"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AdminSearchInput } from "@/components/admin/admin-search-input";
import { ConfirmDeleteButton } from "@/components/admin/confirm-delete-button";
import { PropertySoldButton } from "@/components/admin/property-sold-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatPrice, statusLabel } from "@/lib/format";
import { useMockStore } from "@/lib/mock-store-context";

export default function AdminPropertiesPage() {
  const router = useRouter();
  const { properties, users, deleteProperty } = useMockStore();
  const [query, setQuery] = useState("");

  const userById = useMemo(() => new Map(users.map((user) => [user.id, user])), [users]);

  const publishedCount = useMemo(
    () => properties.filter((property) => property.status === "PUBLISHED").length,
    [properties],
  );
  const publishedSaleCount = useMemo(
    () =>
      properties.filter(
        (property) => property.status === "PUBLISHED" && property.purpose !== "RENT",
      ).length,
    [properties],
  );
  const publishedRentCount = useMemo(
    () =>
      properties.filter(
        (property) => property.status === "PUBLISHED" && property.purpose === "RENT",
      ).length,
    [properties],
  );

  const soldCount = useMemo(
    () => properties.filter((property) => property.status === "SOLD").length,
    [properties],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return properties;
    return properties.filter((property) => {
      const owner = userById.get(property.ownerUserId ?? "");
      const haystack = [
        property.title,
        property.city,
        property.address,
        String(property.price),
        formatPrice(property.price),
        property.listingType === "DIRECT_OWNER" ? "Owner" : "Dealer",
        statusLabel(property.status),
        owner?.fullName,
        owner?.email,
        owner?.phone,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [properties, query, userById]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="type-eyebrow">Inventory</p>
          <h1 className="font-serif text-3xl">Properties</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            <span className="inline-flex items-center rounded-full border border-forest/15 bg-forest/[0.04] px-2.5 py-0.5 text-forest">
              <span className="font-semibold tabular-nums">{publishedCount}</span>
              <span className="ml-1.5 text-forest/70">published</span>
            </span>
            <span className="ml-2 text-forest/60">
              ({publishedSaleCount} buy · {publishedRentCount} rent)
            </span>
            {soldCount > 0 ? <span className="ml-2">· {soldCount} sold</span> : null}
            {properties.length !== publishedCount ? (
              <span className="ml-2">· {properties.length} total</span>
            ) : null}
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/properties/add">Add Property</Link>
        </Button>
      </div>

      <AdminSearchInput
        value={query}
        onChange={setQuery}
        placeholder="Search by title, city, owner, price…"
      />

      <div className="w-full max-w-full overflow-x-auto overscroll-x-contain border border-forest/10 [-webkit-overflow-scrolling:touch]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>City</TableHead>
              <TableHead>Origin</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((property) => (
              <TableRow
                key={property.id}
                className="cursor-pointer hover:bg-forest/[0.04]"
                onClick={() => router.push(`/admin/properties/${property.id}`)}
              >
                <TableCell className="max-w-[14rem] truncate font-medium" title={property.title}>
                  {property.title}
                </TableCell>
                <TableCell>{property.city}</TableCell>
                <TableCell>
                  {property.listingType === "DIRECT_OWNER" ? "Owner" : "Dealer"}
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{statusLabel(property.status)}</Badge>
                </TableCell>
                <TableCell className="text-right">{formatPrice(property.price)}</TableCell>
                <TableCell onClick={(event) => event.stopPropagation()}>
                  <div className="flex items-center justify-end gap-2">
                    <PropertySoldButton property={property} className="rounded-xl" />
                    <Button asChild variant="outline" size="sm" className="rounded-xl">
                      <Link href={`/admin/properties/add?edit=${property.id}`}>Edit</Link>
                    </Button>
                    <ConfirmDeleteButton
                      label={property.title}
                      onConfirm={async () => {
                        await deleteProperty(property.id);
                        toast.success(`Deleted “${property.title}”.`);
                      }}
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  No properties match this search.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
