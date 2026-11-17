"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AdminDetailField,
  AdminDetailModal,
  AdminDetailPlaceholder,
  AdminDetailSection,
} from "@/components/admin/admin-detail-modal";
import { ConfirmDeleteButton } from "@/components/admin/confirm-delete-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  FACEBOOK_LEAD_STATUSES,
  FACEBOOK_LEAD_STATUS_LABELS,
  facebookFieldLabel,
  type FacebookLead,
  type FacebookLeadStatus,
} from "@/lib/facebook-leads";
import { formatDateTime } from "@/lib/format";
import { digitsOnly } from "@/lib/phone-format";

/** Questions already shown in the Contact section. */
const CONTACT_FIELDS = ["full_name", "name", "first_name", "last_name", "phone_number", "phone", "email", "city"];

/** wa.me needs the international number without "+"; Pakistani 03xx numbers get 92 prefixed. */
export function whatsappHref(phone: string) {
  const digits = digitsOnly(phone);
  if (!digits) return "";
  return `https://wa.me/${digits.startsWith("0") ? `92${digits.slice(1)}` : digits}`;
}

export function FacebookLeadDetailModal({
  lead,
  open,
  onOpenChange,
  onUpdate,
  onDelete,
}: {
  lead: FacebookLead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: (patch: { status?: FacebookLeadStatus; notes?: string }) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [cached, setCached] = useState<FacebookLead | null>(null);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (lead) setCached(lead);
  }, [lead]);

  // Reset the notes box only when a different lead opens, not on every live update.
  useEffect(() => {
    if (lead) setNotes(lead.notes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead?.id]);

  const display = lead ?? cached;
  if (!display) return null;

  const answers = display.fields.filter((f) => !CONTACT_FIELDS.includes(f.name.toLowerCase()));
  const wa = whatsappHref(display.phone);

  async function handleStatusChange(status: FacebookLeadStatus) {
    try {
      await onUpdate({ status });
      toast.success(`Status updated to ${FACEBOOK_LEAD_STATUS_LABELS[status]}.`);
    } catch {
      toast.error("Could not update status. Try again.");
    }
  }

  async function saveNotes() {
    try {
      await onUpdate({ notes: notes.trim() });
      toast.success("Notes saved.");
    } catch {
      toast.error("Could not save notes. Try again.");
    }
  }

  const footer = (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <AdminDetailField label="Update status" className="sm:min-w-[220px]">
        <Select value={display.status} onValueChange={(value) => void handleStatusChange(value as FacebookLeadStatus)}>
          <SelectTrigger className="bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FACEBOOK_LEAD_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {FACEBOOK_LEAD_STATUS_LABELS[status]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </AdminDetailField>
      <ConfirmDeleteButton
        variant="link"
        linkText="Delete lead"
        label={display.fullName || display.id}
        description="This Facebook lead will be removed from Firestore permanently."
        onConfirm={onDelete}
      />
    </div>
  );

  return (
    <AdminDetailModal
      open={open}
      onOpenChange={onOpenChange}
      title={display.fullName || "Facebook lead"}
      badges={
        <>
          <Badge variant="outline">{display.platform === "ig" ? "Instagram" : "Facebook"}</Badge>
          <Badge variant="outline">{FACEBOOK_LEAD_STATUS_LABELS[display.status]}</Badge>
        </>
      }
      footer={footer}
    >
      <div className="space-y-8">
        {display.fetchError ? (
          <p className="border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            Facebook sent this lead but its details could not be loaded ({display.fetchError}). Open Meta
            Leads Center and search for lead ID {display.id}.
          </p>
        ) : null}

        <AdminDetailSection title="Contact">
          <div className="grid gap-4 sm:grid-cols-2">
            <AdminDetailField label="Full name">
              {display.fullName || <AdminDetailPlaceholder />}
            </AdminDetailField>
            <AdminDetailField label="Phone">
              {display.phone ? (
                <a href={`tel:${display.phone.replace(/\s/g, "")}`} className="underline-offset-2 hover:underline">
                  {display.phone}
                </a>
              ) : (
                <AdminDetailPlaceholder />
              )}
            </AdminDetailField>
            <AdminDetailField label="Email">
              {display.email ? (
                <a href={`mailto:${display.email}`} className="underline-offset-2 hover:underline">
                  {display.email}
                </a>
              ) : (
                <AdminDetailPlaceholder />
              )}
            </AdminDetailField>
            <AdminDetailField label="City">{display.city || <AdminDetailPlaceholder />}</AdminDetailField>
          </div>
          {wa ? (
            <Button asChild size="sm" className="mt-2 rounded-xl">
              <a href={wa} target="_blank" rel="noopener noreferrer">
                Message on WhatsApp
              </a>
            </Button>
          ) : null}
        </AdminDetailSection>

        {answers.length ? (
          <AdminDetailSection title="Form answers">
            <div className="grid gap-4 sm:grid-cols-2">
              {answers.map((field) => (
                <AdminDetailField key={field.name} label={facebookFieldLabel(field.name)}>
                  {field.value || <AdminDetailPlaceholder />}
                </AdminDetailField>
              ))}
            </div>
          </AdminDetailSection>
        ) : null}

        <AdminDetailSection title="Notes">
          <Textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Call outcome, budget, follow-up date…"
            className="min-h-[90px] bg-white"
          />
          <Button
            size="sm"
            variant="outline"
            className="rounded-xl"
            disabled={notes.trim() === display.notes}
            onClick={() => void saveNotes()}
          >
            Save notes
          </Button>
        </AdminDetailSection>

        <AdminDetailSection title="Ad details">
          <div className="grid gap-4 sm:grid-cols-2">
            <AdminDetailField label="Form">{display.formName || display.formId || <AdminDetailPlaceholder />}</AdminDetailField>
            <AdminDetailField label="Campaign">{display.campaignName || <AdminDetailPlaceholder />}</AdminDetailField>
            <AdminDetailField label="Ad">{display.adName || <AdminDetailPlaceholder />}</AdminDetailField>
            <AdminDetailField label="Submitted">{formatDateTime(display.createdAt)}</AdminDetailField>
            <AdminDetailField label="Lead ID">
              <span className="font-mono text-xs">{display.id}</span>
            </AdminDetailField>
          </div>
        </AdminDetailSection>
      </div>
    </AdminDetailModal>
  );
}
