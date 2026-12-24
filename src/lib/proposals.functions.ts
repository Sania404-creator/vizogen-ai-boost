import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { SITE_URL } from "@/lib/aeo";
import { canDeleteProposal, isSignedProposal, proposalRevisionPatch } from "@/lib/proposal-revision";
import { BILLING_ISSUERS, socialMediaPayment, type BillingIssuer, type BillingTermsType } from "@/lib/social-media-terms";

export interface PricingLine {
  item: string;
  qty: number;
  price: number;
}

export interface ProposalTemplate {
  id: string;
  name: string;
  scope: string;
  deliverables: string[];
  pricing: PricingLine[];
  notes: string;
  terms: string;
}

export interface Proposal {
  id: string;
  lead_id: string;
  title: string;
  client_name: string;
  client_company: string;
  client_email: string;
  scope: string;
  deliverables: string[];
  pricing: PricingLine[];
  currency: string;
  notes: string;
  terms: string;
  valid_until: string | null;
  status: string;
  version: number;
  share_token: string;
  sent_at: string | null;
  viewed_at: string | null;
  created_at: string;
  billing_number?: string | null;
  expires_at?: string | null;
  confirmed_at?: string | null;
  signer_name?: string | null;
  signed_pdf_path?: string | null;
  change_request?: string | null;
  kind?: string;
  issuer_name: BillingIssuer;
  billing_terms_type: BillingTermsType;
}

const PROPOSAL_COLUMNS =
  "issuer_name, billing_terms_type, kind, billing_number, expires_at, confirmed_at, signer_name, signed_pdf_path, change_request, id, lead_id, title, client_name, client_company, client_email, scope, deliverables, pricing, currency, notes, terms, valid_until, status, version, share_token, sent_at, viewed_at, created_at";

const pricingSchema = z.array(
  z.object({
    item: z.string().trim().min(1).max(160),
    qty: z.number().int().min(1).max(999),
    price: z.number().min(0).max(100000000),
  }),
);

export const listTemplates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("crm_proposal_templates")
      .select("id, name, scope, deliverables, pricing, notes, terms")
      .order("created_at", { ascending: true });
    return (data ?? []) as unknown as ProposalTemplate[];
  });

export const saveTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().trim().min(2).max(120),
        scope: z.string().trim().max(4000).default(""),
        deliverables: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
        pricing: pricingSchema.max(20).default([]),
        notes: z.string().trim().max(2000).default(""),
        terms: z.string().trim().max(4000).default(""),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const payload = {
      name: data.name,
      scope: data.scope,
      deliverables: data.deliverables,
      pricing: data.pricing,
      notes: data.notes,
      terms: data.terms,
      created_by: context.userId,
    };
    if (data.id) {
      const { error } = await context.supabase
        .from("crm_proposal_templates")
        .update(payload)
        .eq("id", data.id);
      if (error) throw new Error(error.message);
      return { ok: true };
    }
    const { error } = await context.supabase.from("crm_proposal_templates").insert(payload);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("crm_proposal_templates")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listProposals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("crm_proposals")
      .select(PROPOSAL_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(300);
    return (data ?? []) as unknown as Proposal[];
  });

const proposalSchema = z.object({
  id: z.string().uuid().optional(),
  leadId: z.string().uuid(),
  templateId: z.string().uuid().optional().or(z.literal("")),
  title: z.string().trim().min(2).max(160),
  clientName: z.string().trim().min(2).max(160),
  clientCompany: z.string().trim().max(160).default(""),
  clientEmail: z.string().trim().email().max(200).or(z.literal("")),
  scope: z.string().trim().max(6000).default(""),
  deliverables: z.array(z.string().trim().min(1).max(200)).max(30).default([]),
  pricing: pricingSchema.max(30).default([]),
  currency: z.enum(["INR", "USD"]).default("INR"),
  notes: z.string().trim().max(3000).default(""),
  terms: z.string().trim().max(6000).default(""),
  validUntil: z.string().max(20).optional().or(z.literal("")),
  kind: z.enum(["proposal", "billing"]).default("proposal"),
  issuerName: z.enum(BILLING_ISSUERS).default("Vizogen"),
  billingTermsType: z.enum(["general", "social_media"]).default("general"),
});

export const saveProposal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => proposalSchema.parse(input))
  .handler(async ({ data, context }) => {
    const payload = {
      lead_id: data.leadId,
      template_id: data.templateId || null,
      title: data.title,
      client_name: data.clientName,
      client_company: data.clientCompany,
      client_email: data.clientEmail,
      scope: data.scope,
      deliverables: data.deliverables,
      pricing: data.pricing,
      currency: data.currency,
      notes: data.notes,
      terms: data.terms,
      valid_until: data.validUntil || null,
      kind: data.kind,
      issuer_name: data.issuerName,
      billing_terms_type: data.billingTermsType,
    };

    let editId = data.id;
    let revision: ReturnType<typeof proposalRevisionPatch> | undefined;
    let previous: { status: string; version: number } | undefined;
    if (editId) {
      const { data: existing, error } = await context.supabase
        .from("crm_proposals")
        .select("status, version, lead_id")
        .eq("id", editId)
        .maybeSingle();
      if (error || !existing) throw new Error("Proposal not found or you do not have permission to edit it.");
      if (existing.lead_id !== data.leadId) throw new Error("A revision must belong to the original client.");
      // Signed documents are retained unchanged; create a separate version.
      if (isSignedProposal(existing.status)) editId = undefined;
      else {
        previous = existing;
        revision = proposalRevisionPatch(existing.status, existing.version, crypto.randomUUID().replace(/-/g, ""));
      }
    }
    if (editId && previous && revision) {
      const { data: updated, error } = await context.supabase
        .from("crm_proposals")
        .update({ ...payload, ...revision })
        .eq("id", editId)
        .eq("status", previous.status)
        .eq("version", previous.version)
        .select(PROPOSAL_COLUMNS)
        .single();
      if (error) throw new Error("The proposal changed while you were editing. Please reopen it and try again.");
      return updated as unknown as Proposal;
    }

    const { count } = await context.supabase
      .from("crm_proposals")
      .select("id", { count: "exact", head: true })
      .eq("lead_id", data.leadId);

    const { data: created, error } = await context.supabase
      .from("crm_proposals")
      // Ownership is assigned only on creation; editing must not change visibility.
      .insert({ ...payload, created_by: context.userId, version: (count ?? 0) + 1 })
      .select(PROPOSAL_COLUMNS)
      .single();
    if (error) throw new Error(error.message);
    return created as unknown as Proposal;
  });

export const sendProposal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        subject: z.string().trim().min(3).max(200),
        message: z.string().trim().min(10).max(4000),
        cc: z.array(z.string().trim().email().max(200)).max(5).default([]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: proposal, error } = await context.supabase
      .from("crm_proposals")
      .select(PROPOSAL_COLUMNS)
      .eq("id", data.id)
      .single();
    if (error || !proposal) throw new Error("Proposal not found.");
    const row = proposal as unknown as Proposal;

    if (!row.client_email) throw new Error("A client email address is required to send by email. Please add an email address or share via WhatsApp.");
    if (isSignedProposal(row.status)) throw new Error("This document is already signed. Create a new version instead.");
    const extra = proposal as unknown as { billing_number: string | null };
    let billingNumber = extra.billing_number;
    if (!billingNumber) {
      const { data: n } = await context.supabase.rpc("crm_next_billing_number");
      billingNumber = (n as string | null) ?? `VZ-${row.id.slice(0, 8).toUpperCase()}`;
    }
    const expiresAt = new Date(Date.now() + 14 * 864e5).toISOString();
    const link = `${SITE_URL}/billing/${row.share_token}`;
    const { sendGmail } = await import("@/lib/email.server");
    const { buildBillingSentEmail } = await import("@/lib/crm-emails");
    const { renderBillingPdf, toBase64 } = await import("@/lib/billing-pdf.server");
    const { billingTotals, formatAmount } = await import("@/lib/billing");
    const totals = billingTotals(row.pricing ?? []);
    const pdf = await renderBillingPdf({
      billingNumber,
      issuerName: row.issuer_name,
      billingTermsType: row.billing_terms_type,
      title: row.title,
      clientName: row.client_name,
      clientCompany: row.client_company,
      clientEmail: row.client_email,
      scope: row.scope,
      pricing: row.pricing ?? [],
      currency: row.currency,
      notes: row.notes,
      terms: row.terms,
      validUntil: row.valid_until,
      createdAt: row.created_at,
    });
    const recipients = Array.from(new Set([row.client_email, ...data.cc].map((e) => e.toLowerCase())));
    const sent = await sendGmail(
      recipients.join(", "),
      `Your Quotation/Invoice ${billingNumber} from ${row.issuer_name}`,
      buildBillingSentEmail({
        billingNumber,
        clientName: row.client_name,
        total: formatAmount(totals.total, row.currency),
        validity: new Date(row.valid_until ?? expiresAt).toLocaleDateString("en-IN"),
        link,
        message: data.message,
        issuerName: row.issuer_name,
        ...(row.billing_terms_type === "social_media" ? {
          advance: formatAmount(socialMediaPayment(totals.total, row.created_at).advance, row.currency),
          advanceDue: new Date(socialMediaPayment(totals.total, row.created_at).dueAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }),
        } : {}),
      }),
      [{ filename: `${billingNumber}.pdf`, contentType: "application/pdf", base64: toBase64(pdf) }],
    );
    if (!sent) throw new Error("Email sending failed. Check the Vizogen email connection.");

    const { error: updateError } = await context.supabase
      .from("crm_proposals")
      .update({
        status: "sent",
        sent_at: new Date().toISOString(),
        billing_number: billingNumber,
        expires_at: expiresAt,
        token_used_at: null,
        change_request: null,
        change_requested_at: null,
      })
      .eq("id", row.id)
      .eq("status", row.status)
      .eq("share_token", row.share_token)
      .select("id")
      .single();
    if (updateError) throw new Error("The email was sent, but the proposal changed. Please refresh its status before resending.");

    const { data: member } = await context.supabase
      .from("crm_members")
      .select("full_name, email")
      .eq("user_id", context.userId)
      .maybeSingle();

    await context.supabase.from("crm_activities").insert({
      lead_id: row.lead_id,
      actor_id: context.userId,
      actor_name: member?.full_name || member?.email || "Team",
      type: "proposal_sent",
      body: `${row.kind === "billing" ? "Bill" : "Proposal"} "${row.title}" (v${row.version}) sent to ${recipients.join(", ")}.`,
    });

    await context.supabase
      .from("crm_leads")
      .update({ status: "proposal_sent", last_contacted_at: new Date().toISOString() })
      .eq("id", row.lead_id);

    return { ok: true, link };
  });

/** Marks a proposal as sent over WhatsApp and returns its public link. */
export const sendProposalWhatsApp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: proposal, error } = await context.supabase
      .from("crm_proposals")
      .select(PROPOSAL_COLUMNS)
      .eq("id", data.id)
      .single();
    if (error || !proposal) throw new Error("Proposal not found.");
    const row = proposal as unknown as Proposal;
    if (isSignedProposal(row.status)) throw new Error("This document is already signed. Create a new version instead.");
    const link = `${SITE_URL}/billing/${row.share_token}`;

    const { error: updateError } = await context.supabase
      .from("crm_proposals")
      .update({ status: "sent", sent_at: new Date().toISOString(), expires_at: new Date(Date.now() + 14 * 864e5).toISOString(), token_used_at: null, change_request: null, change_requested_at: null })
      .eq("id", row.id)
      .eq("status", row.status)
      .eq("share_token", row.share_token)
      .select("id")
      .single();
    if (updateError) throw new Error("The proposal changed. Please reopen it before sharing.");

    const { data: member } = await context.supabase
      .from("crm_members")
      .select("full_name, email")
      .eq("user_id", context.userId)
      .maybeSingle();

    await context.supabase.from("crm_activities").insert({
      lead_id: row.lead_id,
      actor_id: context.userId,
      actor_name: member?.full_name || member?.email || "Team",
      type: "proposal_sent",
      body: `Proposal "${row.title}" (v${row.version}) sent on WhatsApp.`,
    });

    await context.supabase
      .from("crm_leads")
      .update({ status: "proposal_sent", last_contacted_at: new Date().toISOString() })
      .eq("id", row.lead_id);

    return { ok: true, link, clientName: row.client_name };
  });

export const setProposalStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["draft", "sent", "viewed", "changes_requested", "accepted", "rejected"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: updated, error } = await context.supabase
      .from("crm_proposals")
      .update({
        status: data.status,
        decided_at:
          data.status === "accepted" || data.status === "rejected"
            ? new Date().toISOString()
            : null,
        ...(data.status === "viewed" ? { viewed_at: new Date().toISOString() } : {}),
      })
      .eq("id", data.id)
      .select("lead_id, title")
      .single();
    if (error) throw new Error(error.message);

    await context.supabase.from("crm_activities").insert({
      lead_id: updated.lead_id,
      actor_id: context.userId,
      actor_name: "Team",
      type: "proposal_status",
      body: `Proposal "${updated.title}" marked ${data.status}.`,
    });
    return { ok: true };
  });

/** Deletes an unsigned proposal or bill created within the last 30 days. */
export const deleteProposal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: existing, error } = await context.supabase
      .from("crm_proposals")
      .select("id, lead_id, title, status, created_at")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!existing) throw new Error("This document was not found.");
    if (isSignedProposal(existing.status)) throw new Error("Signed documents cannot be deleted.");
    if (!canDeleteProposal(existing.status, existing.created_at)) {
      throw new Error("Only documents created within the last 30 days can be deleted.");
    }

    const { data: removed, error: deleteError } = await context.supabase
      .from("crm_proposals")
      .delete()
      .eq("id", data.id)
      .eq("status", existing.status)
      .select("id");
    if (deleteError) throw new Error(deleteError.message);
    if (!removed?.length) throw new Error("The document changed before it could be deleted. Please refresh and try again.");

    await context.supabase.from("crm_activities").insert({
      lead_id: existing.lead_id,
      actor_id: context.userId,
      actor_name: "Team",
      type: "proposal_status",
      body: `Proposal "${existing.title}" deleted.`,
    });
    return { ok: true };
  });

/** Public proposal fetch by share token — marks the proposal as viewed. */
export const viewProposal = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ token: z.string().trim().min(10).max(80) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { createClient } = await import("@supabase/supabase-js");
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const client = createClient(process.env["SUPABASE_URL"]!, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input: RequestInfo | URL, init?: RequestInit) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
            h.delete("Authorization");
          }
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });
    const { data: rows } = await client.rpc("crm_view_proposal", { _token: data.token });
    const row = (rows ?? [])[0];
    return row ? { proposal: row } : { proposal: null };
  });
