/** Facebook / Instagram Lead Ads — shared by the webhook (server) and the admin page (client). */

export const FACEBOOK_LEADS_COLLECTION = "facebookLeads";

export const FACEBOOK_LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "INTERESTED",
  "SITE_VISIT",
  "CLOSED_WON",
  "NOT_INTERESTED",
] as const;

export type FacebookLeadStatus = (typeof FACEBOOK_LEAD_STATUSES)[number];

export const FACEBOOK_LEAD_STATUS_LABELS: Record<FacebookLeadStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  INTERESTED: "Interested",
  SITE_VISIT: "Site visit",
  CLOSED_WON: "Deal done",
  NOT_INTERESTED: "Not interested",
};

/** One answer from the lead form, in the order Facebook sent it. */
export type FacebookLeadField = { name: string; value: string };

export type FacebookLead = {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  fields: FacebookLeadField[];
  formId: string;
  formName: string;
  campaignName: string;
  adName: string;
  platform: string;
  status: FacebookLeadStatus;
  notes: string;
  /** When the person submitted the form (Facebook's created_time). */
  createdAt: string;
  /** Set when the webhook arrived but the details could not be fetched from Facebook. */
  fetchError: string;
};

/** "what_is_your_budget?" → "What is your budget?" */
export function facebookFieldLabel(name: string): string {
  const text = name.replace(/_/g, " ").trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : name;
}

export function isFacebookLeadStatus(value: unknown): value is FacebookLeadStatus {
  return typeof value === "string" && (FACEBOOK_LEAD_STATUSES as readonly string[]).includes(value);
}
