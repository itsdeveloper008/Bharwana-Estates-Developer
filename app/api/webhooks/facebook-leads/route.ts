import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { FACEBOOK_LEADS_COLLECTION, type FacebookLeadField } from "@/lib/facebook-leads";

export const runtime = "nodejs";

/**
 * Facebook / Instagram Lead Ads webhook (Meta app → Webhooks → Page → `leadgen`).
 *  - GET: Meta's one-time subscription check (hub.verify_token must equal FACEBOOK_VERIFY_TOKEN).
 *  - POST: Meta sends only the lead id; we fetch the answers from the Graph API with the
 *    Page token and save them to facebookLeads/{leadgenId} (so re-deliveries never duplicate).
 */

const GRAPH = `https://graph.facebook.com/${process.env.FACEBOOK_GRAPH_VERSION?.trim() || "v24.0"}`;

type LeadgenChange = { field?: string; value?: { leadgen_id?: string; form_id?: string; ad_id?: string } };
type WebhookBody = { object?: string; entry?: { changes?: LeadgenChange[] }[] };
type GraphLead = {
  created_time?: string;
  field_data?: { name?: string; values?: string[] }[];
  form_id?: string;
  ad_id?: string;
  campaign_name?: string;
  ad_name?: string;
  platform?: string;
};

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const expected = process.env.FACEBOOK_VERIFY_TOKEN?.trim();
  if (params.get("hub.mode") === "subscribe" && expected && params.get("hub.verify_token") === expected) {
    return new Response(params.get("hub.challenge") ?? "", { status: 200 });
  }
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

function validSignature(raw: string, header: string | null, secret: string) {
  if (!header?.startsWith("sha256=")) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(raw).digest("hex"));
  const given = Buffer.from(header.slice(7));
  return given.length === expected.length && timingSafeEqual(given, expected);
}

async function graph<T>(path: string, fields: string, token: string): Promise<T> {
  const url = `${GRAPH}/${path}?fields=${fields}&access_token=${encodeURIComponent(token)}`;
  const res = await fetch(url, { cache: "no-store" });
  const json = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!res.ok || json.error) throw new Error(json.error?.message ?? `Graph API ${res.status}`);
  return json;
}

function pick(fields: FacebookLeadField[], ...names: string[]) {
  return fields.find((f) => names.includes(f.name.toLowerCase()))?.value ?? "";
}

async function saveLead(leadId: string, hint: LeadgenChange["value"], token: string) {
  const db = getAdminDb();
  const ref = db.collection(FACEBOOK_LEADS_COLLECTION).doc(leadId);
  const existing = await ref.get();
  if (existing.exists && !existing.data()?.fetchError) return;

  const base = { status: existing.data()?.status ?? "NEW", notes: existing.data()?.notes ?? "", receivedAt: new Date().toISOString() };
  try {
    // Ad / campaign names need ads permissions on the token; fall back to just the answers.
    const lead = await graph<GraphLead>(
      leadId,
      "created_time,field_data,form_id,ad_id,campaign_name,ad_name,platform",
      token,
    ).catch(() => graph<GraphLead>(leadId, "created_time,field_data,form_id,ad_id", token));
    const fields: FacebookLeadField[] = (lead.field_data ?? []).map((f) => ({
      name: String(f.name ?? ""),
      value: (f.values ?? []).join(", "),
    }));
    const formId = lead.form_id ?? hint?.form_id ?? "";
    // Form name is nice-to-have; a missing permission here must not lose the lead.
    const form = formId ? await graph<{ name?: string }>(formId, "name", token).catch(() => ({ name: "" })) : { name: "" };
    const first = pick(fields, "first_name");
    const last = pick(fields, "last_name");

    await ref.set({
      ...base,
      fullName: pick(fields, "full_name", "name") || `${first} ${last}`.trim(),
      phone: pick(fields, "phone_number", "phone"),
      email: pick(fields, "email"),
      city: pick(fields, "city"),
      fields,
      formId,
      formName: form.name ?? "",
      adId: lead.ad_id ?? hint?.ad_id ?? "",
      adName: lead.ad_name ?? "",
      campaignName: lead.campaign_name ?? "",
      platform: lead.platform ?? "",
      createdAt: lead.created_time ? new Date(lead.created_time).toISOString() : base.receivedAt,
      fetchError: "",
    });
  } catch (error) {
    // Keep a placeholder so the lead id is never lost (it can be looked up in Meta Leads Center).
    console.error("Facebook lead fetch failed", leadId, error);
    await ref.set(
      {
        ...base,
        formId: hint?.form_id ?? "",
        createdAt: existing.data()?.createdAt ?? base.receivedAt,
        fetchError: error instanceof Error ? error.message : "Could not fetch lead from Facebook.",
      },
      { merge: true },
    );
  }
}

export async function POST(request: Request) {
  const secret = process.env.FACEBOOK_APP_SECRET?.trim();
  const token = process.env.FACEBOOK_PAGE_ACCESS_TOKEN?.trim();
  if (!secret || !token) {
    return NextResponse.json({ error: "Not configured." }, { status: 503 });
  }

  const raw = await request.text();
  if (!validSignature(raw, request.headers.get("x-hub-signature-256"), secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json({ error: "Not configured." }, { status: 503 });
  }

  let body: WebhookBody;
  try {
    body = JSON.parse(raw) as WebhookBody;
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }
  if (body.object !== "page") return NextResponse.json({ ok: true });

  const changes = (body.entry ?? []).flatMap((e) => e.changes ?? []).filter((c) => c.field === "leadgen");
  await Promise.all(
    changes.map((c) => {
      const id = String(c.value?.leadgen_id ?? "");
      return /^\d+$/.test(id) ? saveLead(id, c.value, token) : null;
    }),
  );
  return NextResponse.json({ ok: true, leads: changes.length });
}
