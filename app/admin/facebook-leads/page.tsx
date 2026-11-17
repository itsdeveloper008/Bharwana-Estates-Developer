"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AdminSearchInput } from "@/components/admin/admin-search-input";
import { FacebookLeadDetailModal, whatsappHref } from "@/components/admin/facebook-lead-detail-modal";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAdminAuth } from "@/lib/admin-auth-context";
import { useMarkAdminModuleViewed } from "@/lib/admin/use-mark-module-viewed";
import { FACEBOOK_LEAD_STATUSES, FACEBOOK_LEAD_STATUS_LABELS, type FacebookLead, type FacebookLeadStatus } from "@/lib/facebook-leads";
import { isFirebaseConfigured, logFirebaseConfigDiagnostics } from "@/lib/firebase/client";
import { whenFirebaseUserReady } from "@/lib/firebase/when-auth-ready";
import { deleteFacebookLead, subscribeFacebookLeads, updateFacebookLead } from "@/lib/firestore/facebook-leads";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function AdminFacebookLeadsPage() {
  useMarkAdminModuleViewed("facebookLeads");
  const { isReady, isAuthenticated } = useAdminAuth();
  const [leads, setLeads] = useState<FacebookLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<FacebookLeadStatus | "ALL">("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!isReady) {
      setLoading(true);
      return;
    }

    if (!isFirebaseConfigured()) {
      logFirebaseConfigDiagnostics("admin/facebook-leads");
      setLoading(false);
      setError("Firebase is not configured.");
      return;
    }

    if (!isAuthenticated) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const stop = whenFirebaseUserReady(
      () =>
        subscribeFacebookLeads(
          (next) => {
            setLeads(next);
            setLoading(false);
            setError(null);
          },
          (err) => {
            console.error(err);
            setError("Could not load Facebook leads from Firestore.");
            setLoading(false);
          },
        ) ?? undefined,
      () => setLoading(false),
    );

    return () => stop();
  }, [isReady, isAuthenticated]);

  const filtered = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return leads.filter((lead) => {
      if (statusFilter !== "ALL" && lead.status !== statusFilter) return false;
      if (!words.length) return true;
      const hay = [lead.fullName, lead.phone, lead.email, lead.city, lead.formName, lead.campaignName, ...lead.fields.map((f) => f.value)]
        .join(" ")
        .toLowerCase();
      return words.every((word) => hay.includes(word));
    });
  }, [leads, query, statusFilter]);

  const counts = useMemo(() => {
    const map = new Map<FacebookLeadStatus, number>();
    for (const lead of leads) map.set(lead.status, (map.get(lead.status) ?? 0) + 1);
    return map;
  }, [leads]);

  const selected = leads.find((lead) => lead.id === selectedId) ?? null;

  return (
    <div>
      <p className="type-eyebrow">Pipeline</p>
      <h1 className="mb-2 font-serif text-2xl sm:text-3xl">Facebook Leads</h1>
      <p className="mb-8 max-w-2xl text-sm text-muted-foreground">
        Leads from your Facebook and Instagram lead forms. New ones appear here automatically within seconds.
      </p>

      {error && (
        <p className="mb-4 border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        {(["ALL", ...FACEBOOK_LEAD_STATUSES] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs tracking-wide transition",
              statusFilter === status
                ? "border-forest bg-forest text-ivory"
                : "border-forest/15 bg-white text-forest hover:border-forest/40",
            )}
          >
            {status === "ALL" ? "All" : FACEBOOK_LEAD_STATUS_LABELS[status]} (
            {status === "ALL" ? leads.length : counts.get(status) ?? 0})
          </button>
        ))}
      </div>

      <AdminSearchInput value={query} onChange={setQuery} placeholder="Search name, phone, city, answers…" />

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="h-12 animate-pulse border border-forest/10 bg-cream/60" />
          ))}
        </div>
      ) : (
        <div className="w-full max-w-full overflow-x-auto overscroll-x-contain border border-forest/10 [-webkit-overflow-scrolling:touch]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>City</TableHead>
                <TableHead>Form / campaign</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Received</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((lead) => {
                const wa = whatsappHref(lead.phone);
                return (
                  <TableRow key={lead.id} className="cursor-pointer" onClick={() => setSelectedId(lead.id)}>
                    <TableCell className="font-medium">
                      {lead.fullName || (lead.fetchError ? "Details not loaded" : "-")}
                    </TableCell>
                    <TableCell>
                      {wa ? (
                        <a
                          href={wa}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(event) => event.stopPropagation()}
                          className="underline-offset-2 hover:underline"
                        >
                          {lead.phone}
                        </a>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell>{lead.city || "-"}</TableCell>
                    <TableCell className="max-w-xs truncate text-sm text-muted-foreground">
                      {lead.campaignName || lead.formName || "-"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{FACEBOOK_LEAD_STATUS_LABELS[lead.status]}</Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{formatDateTime(lead.createdAt)}</TableCell>
                  </TableRow>
                );
              })}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                    {leads.length === 0 ? "No Facebook leads yet." : "No leads match this filter."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <FacebookLeadDetailModal
        lead={selected}
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelectedId(null)}
        onUpdate={(patch) => (selected ? updateFacebookLead(selected.id, patch) : Promise.resolve())}
        onDelete={async () => {
          if (!selected) return;
          const label = selected.fullName || selected.id;
          await deleteFacebookLead(selected.id);
          setSelectedId(null);
          toast.success(`Deleted lead “${label}”.`);
        }}
      />
    </div>
  );
}
