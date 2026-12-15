"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminSearchInput } from "@/components/admin/admin-search-input";
import { PropertyRowMenu } from "@/components/admin/property-row-menu";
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

const PAGE_SIZE = 15;

/** Page number lives in `?page=` so Back from a listing returns to the same page. */
function readPageFromUrl(): number {
  const value = Number(new URLSearchParams(window.location.search).get("page"));
  return Number.isInteger(value) && value > 1 ? value : 1;
}

export default function AdminPropertiesPage() {
  const router = useRouter();
  const { properties, users } = useMockStore();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const tableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPage(readPageFromUrl());
  }, []);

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

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, currentPage]);

  function goToPage(next: number) {
    const clamped = Math.min(Math.max(1, next), totalPages);
    setPage(clamped);
    const url = new URL(window.location.href);
    if (clamped > 1) url.searchParams.set("page", String(clamped));
    else url.searchParams.delete("page");
    window.history.replaceState(window.history.state, "", url);
    tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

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
        onChange={(value) => {
          setQuery(value);
          if (currentPage !== 1) goToPage(1);
        }}
        placeholder="Search by title, city, owner, price…"
      />

      <div
        ref={tableRef}
        className="w-full max-w-full scroll-mt-24 overflow-x-auto overscroll-x-contain border border-forest/10 [-webkit-overflow-scrolling:touch]"
      >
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
            {pageItems.map((property) => (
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
                  <div className="flex justify-end">
                    <PropertyRowMenu property={property} />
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

      {filtered.length > PAGE_SIZE ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Showing {(currentPage - 1) * PAGE_SIZE + 1}–
            {Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length}
          </p>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              disabled={currentPage <= 1}
              onClick={() => goToPage(currentPage - 1)}
            >
              Previous
            </Button>
            <p className="text-sm tabular-nums text-muted-foreground">
              Page {currentPage} of {totalPages}
            </p>
            <Button
              type="button"
              className="rounded-xl"
              disabled={currentPage >= totalPages}
              onClick={() => goToPage(currentPage + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
