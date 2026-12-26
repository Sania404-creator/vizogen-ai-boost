import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DOCTOR_PATTERN, DOCTOR_TAG, isDoctorLead } from "./crm-detection";
import type { Proposal } from "./proposals.functions";

export { DOCTOR_PATTERN, DOCTOR_TAG, isDoctorLead };

export const LEAD_SOURCES = [
  "website_demo",
  "website_popup",
  "website",
  "meta_ads",
  "whatsapp",
  "manual",
  "referral",
  "other",
] as const;

/** Sources offered when a rep adds a lead by hand. */
export const MANUAL_LEAD_SOURCES = [
  "manual",
  "meta_ads",
  "website",
  "whatsapp",
  "referral",
  "other",
] as const;

export const LEAD_SOURCE_LABELS: Record<string, string> = {
  website_demo: "Website demo",
  website_popup: "Website popup",
  website: "Website",
  meta_ads: "Meta Ads",
  whatsapp: "WhatsApp",
  manual: "Manual",
  referral: "Referral",
  other: "Other",
};

export const LOST_REASONS = [
  "Price",
  "No Response",
  "Chose Competitor",
  "Not a Fit",
  "Timing",
  "Other",
] as const;

export interface CrmMember {
  user_id: string;
  full_name: string;
  email: string;
  can_view_all: boolean;
  active: boolean;
  role: "admin" | "sales_rep";
}

export interface Stage {
  key: string;
  label: string;
  position: number;
  kind: string;
}

export interface Lead {
  id: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  job_title: string | null;
  source: string;
  status: string;
  assigned_to: string | null;
  requested_demo_at: string | null;
  requested_demo_label: string | null;
  message: string | null;
  source_page: string | null;
  follow_up_on: string | null;
  tags: string[];
  lost_reason: string | null;
  last_contacted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Activity {
  id: string;
  lead_id: string;
  actor_name: string;
  type: string;
  body: string;
  created_at: string;
}

const LEAD_COLUMNS =
  "id, name, email, phone, company, job_title, source, status, assigned_to, requested_demo_at, requested_demo_label, message, source_page, follow_up_on, tags, lost_reason, last_contacted_at, created_at, updated_at";

/** The permanent owner Admin account. Its Admin seat can never be changed. */
export const OWNER_EMAIL = "info.vizogen@gmail.com";

/** Signed-in CRM identity. The very first signed-in user claims the Admin seat. */
export const getCrmSession = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId, claims } = context;
    const email = (claims as { email?: string }).email ?? "";
    const isOwner = email.toLowerCase() === OWNER_EMAIL;


    let { data: member } = await supabase
      .from("crm_members")
      .select("user_id, full_name, email, can_view_all, active")
      .eq("user_id", userId)
      .maybeSingle();

    const { data: roleRows } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);

    let isAdmin = (roleRows ?? []).some((r) => r.role === "admin");

    if (isOwner) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      if (!isAdmin) {
        await supabaseAdmin.from("user_roles").insert({ user_id: userId, role: "admin" });
        isAdmin = true;
      }
      if (!member || !member.active || !member.can_view_all) {
        await supabaseAdmin.from("crm_members").upsert(
          {
            user_id: userId,
            email,
            full_name: member?.full_name || "Vizogen Admin",
            can_view_all: true,
            active: true,
          },
          { onConflict: "user_id" },
        );
        member = {
          user_id: userId,
          email,
          full_name: member?.full_name || "Vizogen Admin",
          can_view_all: true,
          active: true,
        };
      }
    }

    if (!member) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { count } = await supabaseAdmin
        .from("crm_members")
        .select("user_id", { count: "exact", head: true });
      if (!count) {
        await supabaseAdmin.from("crm_members").insert({
          user_id: userId,
          email,
          full_name: email.split("@")[0] ?? "Admin",
          can_view_all: true,
          active: true,
        });
        await supabaseAdmin
          .from("user_roles")
          .insert({ user_id: userId, role: "admin" });
        isAdmin = true;
        member = {
          user_id: userId,
          email,
          full_name: email.split("@")[0] ?? "Admin",
          can_view_all: true,
          active: true,
        };
      }
    }

    if (!member || !member.active) {
      return { member: null, isAdmin: false, canViewAll: false, email, isOwner: false };
    }


    return {
      member: { ...member, role: isAdmin ? "admin" : "sales_rep" } as CrmMember,
      isAdmin,
      canViewAll: isAdmin || member.can_view_all,
      email,
      isOwner,
    };
  });

export const listStages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("crm_stages")
      .select("key, label, position, kind")
      .order("position", { ascending: true });
    return (data ?? []) as Stage[];
  });

export const listTeam = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ data: members }, { data: roles }] = await Promise.all([
      context.supabase
        .from("crm_members")
        .select("user_id, full_name, email, can_view_all, active")
        .order("created_at", { ascending: true }),
      context.supabase.from("user_roles").select("user_id, role"),
    ]);
    const adminIds = new Set(
      (roles ?? []).filter((r) => r.role === "admin").map((r) => r.user_id),
    );
    return (members ?? []).map((m) => ({
      ...m,
      role: adminIds.has(m.user_id) ? "admin" : "sales_rep",
    })) as CrmMember[];
  });

const filterSchema = z.object({
  status: z.string().trim().max(40).optional(),
  assignedTo: z.string().max(60).optional(),
  source: z.string().trim().max(40).optional(),
  tag: z.string().trim().max(40).optional(),
  search: z.string().trim().max(120).optional(),
  due: z.enum(["today", "overdue", "week"]).optional(),
  createdFrom: z.string().max(30).optional(),
  createdTo: z.string().max(30).optional(),
});

export const listLeads = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => filterSchema.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    let query = context.supabase
      .from("crm_leads")
      .select(LEAD_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(500);

    if (data.status) query = query.eq("status", data.status);
    if (data.source) query = query.eq("source", data.source);
    if (data.assignedTo === "unassigned") query = query.is("assigned_to", null);
    else if (data.assignedTo) query = query.eq("assigned_to", data.assignedTo);
    if (data.tag) query = query.contains("tags", [data.tag]);
    if (data.createdFrom) query = query.gte("created_at", data.createdFrom);
    if (data.createdTo) query = query.lte("created_at", data.createdTo);
    if (data.search) {
      const term = `%${data.search}%`;
      query = query.or(
        `name.ilike.${term},email.ilike.${term},company.ilike.${term},phone.ilike.${term}`,
      );
    }
    const today = new Date().toISOString().slice(0, 10);
    if (data.due === "today") query = query.eq("follow_up_on", today);
    if (data.due === "overdue") query = query.lt("follow_up_on", today);
    if (data.due === "week") {
      const week = new Date(Date.now() + 6 * 864e5).toISOString().slice(0, 10);
      query = query.gte("follow_up_on", today).lte("follow_up_on", week);
    }

    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);
    return (rows ?? []) as Lead[];
  });

/** Database-level counts for the lead date-range summary row. */
export const leadRangeSummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => filterSchema.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const base = (extra?: { tag?: string; source?: string }) => {
      let query = context.supabase
        .from("crm_leads")
        .select("id", { count: "exact", head: true });
      if (data.status) query = query.eq("status", data.status);
      if (extra?.source ?? data.source) query = query.eq("source", extra?.source ?? data.source!);
      if (data.assignedTo === "unassigned") query = query.is("assigned_to", null);
      else if (data.assignedTo) query = query.eq("assigned_to", data.assignedTo);
      const tag = extra?.tag ?? data.tag;
      if (tag) query = query.contains("tags", [tag]);
      if (data.createdFrom) query = query.gte("created_at", data.createdFrom);
      if (data.createdTo) query = query.lte("created_at", data.createdTo);
      if (data.search) {
        const term = `%${data.search}%`;
        query = query.or(
          `name.ilike.${term},email.ilike.${term},company.ilike.${term},phone.ilike.${term}`,
        );
      }
      return query;
    };

    const [totalRes, doctorRes, ...sourceRes] = await Promise.all([
      base(),
      base({ tag: DOCTOR_TAG }),
      ...LEAD_SOURCES.map((s) => base({ source: s })),
    ]);

    const bySource: { source: string; label: string; count: number }[] = [];
    LEAD_SOURCES.forEach((s, i) => {
      const count = sourceRes[i]?.count ?? 0;
      if (count > 0) bySource.push({ source: s, label: LEAD_SOURCE_LABELS[s] ?? s, count });
    });

    return {
      total: totalRes.count ?? 0,
      doctor: doctorRes.count ?? 0,
      bySource: bySource.sort((a, b) => b.count - a.count),
    };
  });

/** Date-filtered sales performance for the CRM Reports dashboard. */
export const getSalesDashboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        createdFrom: z.string().max(30).optional(),
        createdTo: z.string().max(30).optional(),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    let leadsQuery = context.supabase
      .from("crm_leads")
      .select("id, source, status, tags");
    if (data.createdFrom) leadsQuery = leadsQuery.gte("created_at", data.createdFrom);
    if (data.createdTo) leadsQuery = leadsQuery.lte("created_at", data.createdTo);

    const [{ data: leads, error: leadsError }, { data: stages, error: stagesError }] =
      await Promise.all([
        leadsQuery,
        context.supabase
          .from("crm_stages")
          .select("key, label, position")
          .order("position", { ascending: true }),
      ]);
    if (leadsError) throw new Error(leadsError.message);
    if (stagesError) throw new Error(stagesError.message);

    const rows = leads ?? [];
    const doctorRows = rows.filter((lead) => (lead.tags ?? []).includes(DOCTOR_TAG));
    const won = rows.filter((lead) => lead.status === "won").length;
    const bySource = LEAD_SOURCES.map((source) => ({
      source,
      label: LEAD_SOURCE_LABELS[source] ?? source,
      count: rows.filter((lead) => lead.source === source).length,
    }))
      .filter((source) => source.count > 0)
      .sort((a, b) => b.count - a.count);
    const doctorPipeline = (stages ?? []).map((stage) => ({
      key: stage.key,
      label: stage.label,
      count: doctorRows.filter((lead) => lead.status === stage.key).length,
    }));

    const leadIds = rows.map((lead) => lead.id);
    let proposals: { pricing: unknown; currency: string }[] = [];
    if (leadIds.length) {
      const { data: proposalRows, error: proposalError } = await context.supabase
        .from("crm_proposals")
        .select("pricing, currency")
        .in("status", ["accepted", "confirmed"])
        .in("lead_id", leadIds);
      if (proposalError) throw new Error(proposalError.message);
      proposals = proposalRows ?? [];
    }

    const revenueByCurrency = proposals.reduce<Record<string, number>>((totals, proposal) => {
      const lines = Array.isArray(proposal.pricing)
        ? (proposal.pricing as { qty?: number; price?: number }[])
        : [];
      const value = lines.reduce((sum, line) => sum + (line.qty ?? 0) * (line.price ?? 0), 0);
      const currency = proposal.currency || "INR";
      totals[currency] = (totals[currency] ?? 0) + value;
      return totals;
    }, {});

    return {
      total: rows.length,
      doctor: doctorRows.length,
      won,
      conversionRate: rows.length ? Math.round((won / rows.length) * 1000) / 10 : 0,
      revenueByCurrency,
      bySource,
      doctorPipeline,
    };
  });



export const getLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const [{ data: lead }, { data: activities }, { data: proposals }] = await Promise.all([
      context.supabase.from("crm_leads").select(LEAD_COLUMNS).eq("id", data.id).maybeSingle(),
      context.supabase
        .from("crm_activities")
        .select("id, lead_id, actor_name, type, body, created_at")
        .eq("lead_id", data.id)
        .order("created_at", { ascending: false })
        .limit(200),
      context.supabase
        .from("crm_proposals")
        .select("id, lead_id, kind, issuer_name, billing_terms_type, client_name, client_company, client_email, scope, deliverables, pricing, currency, notes, terms, title, status, version, share_token, valid_until, sent_at, viewed_at, created_at, billing_number, expires_at, confirmed_at, signer_name, signed_pdf_path, change_request, change_requested_at")
        .eq("lead_id", data.id)
        .order("created_at", { ascending: false }),
    ]);
    if (!lead) throw new Error("Lead not found or not assigned to you.");
    return {
      lead: lead as Lead,
      activities: (activities ?? []) as Activity[],
      proposals: (proposals ?? []) as unknown as Proposal[],
    };
  });

async function actorName(
  supabase: { from: (t: "crm_members") => any },
  userId: string,
  fallback: string,
) {
  const { data } = await supabase
    .from("crm_members")
    .select("full_name, email")
    .eq("user_id", userId)
    .maybeSingle();
  return data?.full_name || data?.email || fallback;
}

async function log(
  context: { supabase: any; userId: string; claims: unknown },
  leadId: string,
  type: string,
  body: string,
) {
  const email = (context.claims as { email?: string }).email ?? "Team";
  const name = await actorName(context.supabase, context.userId, email);
  await context.supabase.from("crm_activities").insert({
    lead_id: leadId,
    actor_id: context.userId,
    actor_name: name,
    type,
    body,
  });
}

const leadInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200).optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  company: z.string().trim().max(160).optional().or(z.literal("")),
  jobTitle: z.string().trim().max(120).optional().or(z.literal("")),
  source: z.enum(LEAD_SOURCES).default("manual"),
  status: z.string().trim().max(40).default("new"),
  assignedTo: z.string().uuid().optional().or(z.literal("")),
  followUpOn: z.string().max(20).optional().or(z.literal("")),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  message: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const createLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => leadInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: created, error } = await context.supabase
      .from("crm_leads")
      .insert({
        name: data.name,
        email: data.email || "",
        phone: data.phone || "",
        company: data.company || "",
        job_title: data.jobTitle || null,
        source: data.source,
        status: data.status,
        assigned_to: data.assignedTo || context.userId,
        follow_up_on: data.followUpOn || null,
        tags: withDoctorTag(data.tags, { name: data.name, company: data.company }),
        message: data.message || null,
        created_by: context.userId,
      })
      .select(LEAD_COLUMNS)
      .single();
    if (error) throw new Error(error.message);
    const lead = created as Lead;
    await log(context, lead.id, "created", `Lead created (${data.source.replace("_", " ")}).`);
    return lead;
  });

const updateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(30).optional(),
  company: z.string().trim().max(160).optional(),
  jobTitle: z.string().trim().max(120).optional(),
  status: z.string().trim().max(40).optional(),
  lostReason: z.string().trim().max(60).optional(),
  assignedTo: z.string().max(60).optional(),
  followUpOn: z.string().max(20).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
  markContacted: z.boolean().optional(),
});

export const updateLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => updateSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: before } = await context.supabase
      .from("crm_leads")
      .select("status, assigned_to")
      .eq("id", data.id)
      .maybeSingle();
    if (!before) throw new Error("Lead not found.");

    const payload: Record<string, string | string[] | null> = {};
    if (data.name !== undefined) payload["name"] = data.name;
    if (data.email !== undefined) payload["email"] = data.email;
    if (data.phone !== undefined) payload["phone"] = data.phone;
    if (data.company !== undefined) payload["company"] = data.company;
    if (data.jobTitle !== undefined) payload["job_title"] = data.jobTitle || null;
    if (data.status !== undefined) payload["status"] = data.status;
    if (data.lostReason !== undefined) payload["lost_reason"] = data.lostReason || null;
    if (data.assignedTo !== undefined) payload["assigned_to"] = data.assignedTo || null;
    if (data.followUpOn !== undefined) payload["follow_up_on"] = data.followUpOn || null;
    if (data.tags !== undefined) payload["tags"] = data.tags;
    if (data.markContacted) payload["last_contacted_at"] = new Date().toISOString();
    if (data.status === "lost" && !data.lostReason) {
      throw new Error("Pick a reason before marking a lead as lost.");
    }

    const { data: updated, error } = await context.supabase
      .from("crm_leads")
      .update(payload as never)
      .eq("id", data.id)
      .select(LEAD_COLUMNS)
      .single();
    if (error) throw new Error(error.message);

    if (data.status && data.status !== before.status) {
      await log(
        context,
        data.id,
        "status_change",
        `Stage moved from ${before.status} to ${data.status}${
          data.lostReason ? ` (${data.lostReason})` : ""
        }.`,
      );
    }
    if (data.markContacted) await log(context, data.id, "contacted", "Marked as contacted.");
    if (data.followUpOn) {
      await log(context, data.id, "follow_up", `Follow-up scheduled for ${data.followUpOn}.`);
    }
    if (data.assignedTo && data.assignedTo !== before.assigned_to) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("crm_notifications").insert({
        user_id: data.assignedTo,
        type: "lead_assigned",
        title: "New lead assigned to you",
        body: (updated as Lead).name,
        lead_id: data.id,
      });
      await log(context, data.id, "assigned", "Lead reassigned.");
    }
    return updated as Lead;
  });

export const addActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        leadId: z.string().uuid(),
        type: z.enum(["note", "call", "email", "meeting"]),
        body: z.string().trim().min(1).max(3000),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await log(context, data.leadId, data.type, data.body);
    if (data.type === "call" || data.type === "email") {
      await context.supabase
        .from("crm_leads")
        .update({ last_contacted_at: new Date().toISOString() })
        .eq("id", data.leadId);
    }
    return { ok: true };
  });

export const deleteLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("crm_leads").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------------------------------- team --------------------------------- */

const inviteSchema = z.object({
  email: z.string().trim().email().max(200),
  fullName: z.string().trim().min(2).max(120),
  password: z.string().min(8).max(72),
  role: z.enum(["admin", "sales_rep"]),
  canViewAll: z.boolean().default(false),
});

export const inviteMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => inviteSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Only Admins can add team members.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName },
    });
    if (error || !created.user) throw new Error(error?.message ?? "Could not create the account.");

    await supabaseAdmin.from("crm_members").upsert(
      {
        user_id: created.user.id,
        email: data.email,
        full_name: data.fullName,
        can_view_all: data.canViewAll,
        active: true,
      },
      { onConflict: "user_id" },
    );
    await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: created.user.id, role: data.role }, { onConflict: "user_id,role" });

    const { sendGmail } = await import("@/lib/email.server");
    const { buildCrmInviteEmail } = await import("@/lib/crm-emails");
    await sendGmail(
      data.email,
      "Your Vizogen CRM account is ready",
      buildCrmInviteEmail({ fullName: data.fullName, email: data.email, password: data.password }),
    );

    return { ok: true };
  });

export const updateMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        userId: z.string().uuid(),
        role: z.enum(["admin", "sales_rep"]).optional(),
        canViewAll: z.boolean().optional(),
        active: z.boolean().optional(),
        fullName: z.string().trim().min(2).max(120).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Only Admins can manage the team.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const actorEmail = ((context.claims as { email?: string }).email ?? "").toLowerCase();
    const actorIsOwner = actorEmail === OWNER_EMAIL;

    const { data: target } = await supabaseAdmin
      .from("crm_members")
      .select("email")
      .eq("user_id", data.userId)
      .maybeSingle();
    const targetEmail = (target?.email ?? "").toLowerCase();
    if (targetEmail === OWNER_EMAIL) {
      if (!actorIsOwner) {
        throw new Error("The owner Admin account cannot be edited by other Admins.");
      }
      if (data.role && data.role !== "admin") {
        throw new Error("The owner account is a permanent Admin and cannot be changed.");
      }
      if (data.active === false || data.canViewAll === false) {
        throw new Error("The owner account is a permanent Admin and cannot be restricted.");
      }
    } else if (!actorIsOwner && data.userId !== context.userId) {
      const { data: targetIsAdmin } = await context.supabase.rpc("has_role", {
        _user_id: data.userId,
        _role: "admin",
      });
      if (targetIsAdmin) {
        throw new Error("Only the owner Admin can change another Admin's access.");
      }
    }

    const payload: Record<string, string | boolean> = {};
    if (data.canViewAll !== undefined) payload["can_view_all"] = data.canViewAll;
    if (data.active !== undefined) payload["active"] = data.active;
    if (data.fullName !== undefined) payload["full_name"] = data.fullName;
    if (Object.keys(payload).length) {
      await supabaseAdmin
        .from("crm_members")
        .update(payload as never)
        .eq("user_id", data.userId);
    }
    if (data.role) {
      await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
      await supabaseAdmin.from("user_roles").insert({ user_id: data.userId, role: data.role });
    }
    return { ok: true };
  });

export const removeMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Only Admins can remove team members.");
    if (data.userId === context.userId) throw new Error("You cannot remove your own account.");

    const actorEmail = ((context.claims as { email?: string }).email ?? "").toLowerCase();
    const actorIsOwner = actorEmail === OWNER_EMAIL;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: target } = await supabaseAdmin
      .from("crm_members")
      .select("email")
      .eq("user_id", data.userId)
      .maybeSingle();
    if (!target) throw new Error("That member no longer exists.");
    if ((target.email ?? "").toLowerCase() === OWNER_EMAIL) {
      throw new Error("The owner Admin is permanent and cannot be removed.");
    }

    const { data: targetIsAdmin } = await context.supabase.rpc("has_role", {
      _user_id: data.userId,
      _role: "admin",
    });
    if (targetIsAdmin && !actorIsOwner) {
      throw new Error("Only the owner Admin can remove another Admin.");
    }

    await supabaseAdmin.from("crm_leads").update({ assigned_to: null }).eq("assigned_to", data.userId);
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
    await supabaseAdmin.from("crm_members").delete().eq("user_id", data.userId);
    await supabaseAdmin.auth.admin.deleteUser(data.userId);
    return { ok: true };
  });



/* ------------------------- main admin team access ------------------------ */

async function assertOwner(context: { supabase: { rpc: Function }; userId: string }) {
  const { data: isOwner } = await context.supabase.rpc("crm_is_owner", {
    _user_id: context.userId,
  });
  if (!isOwner) throw new Error("Only the main admin can do this.");
}

export interface MemberSignIn {
  user_id: string;
  email: string;
  joined_at: string | null;
  last_sign_in_at: string | null;
}

/** Main admin only: each member's login email, joining date and last sign-in. */
export const listTeamSignIns = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MemberSignIn[]> => {
    await assertOwner(context as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: members } = await supabaseAdmin.from("crm_members").select("user_id");
    const rows = await Promise.all(
      (members ?? []).map(async (m) => {
        const { data } = await supabaseAdmin.auth.admin.getUserById(m.user_id);
        return {
          user_id: m.user_id,
          email: data.user?.email ?? "",
          joined_at: data.user?.created_at ?? null,
          last_sign_in_at: data.user?.last_sign_in_at ?? null,
        };
      }),
    );
    return rows;
  });

/** Main admin only: a one-time sign-in for a team member's dashboard, no password needed. */
export const openMemberDashboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertOwner(context as never);
    if (data.userId === context.userId) throw new Error("You are already signed in as yourself.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: member } = await supabaseAdmin
      .from("crm_members")
      .select("full_name, email, active")
      .eq("user_id", data.userId)
      .maybeSingle();
    if (!member) throw new Error("That member no longer exists.");
    if (!member.active) throw new Error("Activate this member before opening their dashboard.");

    const { data: account } = await supabaseAdmin.auth.admin.getUserById(data.userId);
    const email = account.user?.email;
    if (!email) throw new Error("This member has no login email.");

    const { data: link, error } = await supabaseAdmin.auth.admin.generateLink({
      type: "magiclink",
      email,
    });
    const tokenHash = link?.properties?.hashed_token;
    if (error || !tokenHash) throw new Error("Could not open this dashboard. Please try again.");

    console.info(`[crm] main admin opened the dashboard of member ${data.userId}`);
    return { tokenHash, name: member.full_name || email };
  });

/* ------------------------------- dashboard ------------------------------- */

export const getCrmDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: leads } = await context.supabase
      .from("crm_leads")
      .select("id, status, source, assigned_to, follow_up_on, created_at, updated_at");
    const { data: proposals } = await context.supabase
      .from("crm_proposals")
      .select("id, status, sent_at, created_at");
    const { data: members } = await context.supabase
      .from("crm_members")
      .select("user_id, full_name, email");

    const rows = leads ?? [];
    const today = new Date().toISOString().slice(0, 10);
    const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
    const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString();

    const byStage: Record<string, number> = {};
    const bySource: Record<string, number> = {};
    for (const r of rows) {
      byStage[r.status] = (byStage[r.status] ?? 0) + 1;
      bySource[r.source] = (bySource[r.source] ?? 0) + 1;
    }

    const won = rows.filter((r) => r.status === "won");
    const closed = rows.filter((r) => r.status === "won" || r.status === "lost");
    const leaderboard = (members ?? [])
      .map((m) => ({
        name: m.full_name || m.email,
        won: won.filter((r) => r.assigned_to === m.user_id).length,
        total: rows.filter((r) => r.assigned_to === m.user_id).length,
      }))
      .sort((a, b) => b.won - a.won);

    const avgDaysToClose = won.length
      ? Math.round(
          (won.reduce(
            (sum, r) => sum + (new Date(r.updated_at).getTime() - new Date(r.created_at).getTime()),
            0,
          ) /
            won.length /
            864e5) *
            10,
        ) / 10
      : 0;

    return {
      totals: {
        all: rows.length,
        week: rows.filter((r) => r.created_at >= weekAgo).length,
        month: rows.filter((r) => r.created_at >= monthAgo).length,
        won: won.length,
        dueToday: rows.filter((r) => r.follow_up_on === today).length,
        overdue: rows.filter((r) => r.follow_up_on && r.follow_up_on < today).length,
        proposalsMonth: (proposals ?? []).filter((p) => (p.sent_at ?? "") >= monthAgo).length,
        winRate: closed.length ? Math.round((won.length / closed.length) * 100) : 0,
        avgDaysToClose,
      },
      byStage,
      bySource,
      leaderboard,
    };
  });

export const listNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("crm_notifications")
      .select("id, type, title, body, lead_id, read_at, created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(30);
    return data ?? [];
  });

export const markNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await context.supabase
      .from("crm_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", context.userId)
      .is("read_at", null);
    return { ok: true };
  });

export interface FunnelStep {
  key: string;
  label: string;
  count: number;
}

export interface FunnelSource {
  source: string;
  steps: FunnelStep[];
}

const STAGE_ORDER = [
  "new",
  "contacted",
  "demo_scheduled",
  "demo_completed",
  "proposal_sent",
  "negotiation",
  "won",
];

export const FUNNEL_STEPS = [
  { key: "leads", label: "Leads captured" },
  { key: "contacted", label: "Contacted" },
  { key: "demo", label: "Demo booked" },
  { key: "demoDone", label: "Demo completed" },
  { key: "proposal", label: "Proposal sent" },
  { key: "viewed", label: "Proposal viewed" },
  { key: "won", label: "Closed won" },
] as const;

export const getSalesFunnel = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ days: z.number().int().min(0).max(3650).default(90) }).parse(data ?? {}),
  )
  .handler(async ({ data, context }) => {
    const since = data.days
      ? new Date(Date.now() - data.days * 864e5).toISOString()
      : "1970-01-01T00:00:00.000Z";

    const { data: leadRows } = await context.supabase
      .from("crm_leads")
      .select("id, source, status, requested_demo_at, last_contacted_at, created_at, updated_at")
      .gte("created_at", since);
    const { data: proposalRows } = await context.supabase
      .from("crm_proposals")
      .select("lead_id, sent_at, viewed_at, pricing, currency, status");

    const leads = leadRows ?? [];
    const proposals = proposalRows ?? [];

    const sentByLead = new Set(proposals.filter((p) => p.sent_at).map((p) => p.lead_id));
    const viewedByLead = new Set(proposals.filter((p) => p.viewed_at).map((p) => p.lead_id));
    const anyProposal = new Set(proposals.map((p) => p.lead_id));

    const stageIdx = (s: string) => STAGE_ORDER.indexOf(s);

    const flags = leads.map((l) => {
      const idx = stageIdx(l.status);
      const contacted = Boolean(l.last_contacted_at) || idx >= 1 || anyProposal.has(l.id);
      const demo = Boolean(l.requested_demo_at) || idx >= 2 || anyProposal.has(l.id);
      const demoDone = idx >= 3 || anyProposal.has(l.id);
      const proposal = sentByLead.has(l.id) || idx >= 4;
      return {
        source: l.source,
        leads: true,
        contacted,
        demo,
        demoDone,
        proposal,
        viewed: viewedByLead.has(l.id),
        won: l.status === "won",
        lost: l.status === "lost",
        createdAt: l.created_at,
        updatedAt: l.updated_at,
      };
    });

    const build = (rows: typeof flags): FunnelStep[] =>
      FUNNEL_STEPS.map((s) => ({
        key: s.key,
        label: s.label,
        count: rows.filter((r) => r[s.key as keyof typeof r] === true).length,
      }));

    const sources = Array.from(new Set(flags.map((f) => f.source))).sort();
    const bySource: FunnelSource[] = sources.map((source) => ({
      source,
      steps: build(flags.filter((f) => f.source === source)),
    }));

    const wonRows = flags.filter((f) => f.won);
    const avgDaysToWin = wonRows.length
      ? Math.round(
          (wonRows.reduce(
            (sum, r) => sum + (new Date(r.updatedAt).getTime() - new Date(r.createdAt).getTime()),
            0,
          ) /
            wonRows.length /
            864e5) *
            10,
        ) / 10
      : 0;

    const wonValue = proposals
      .filter((p) => (p.status === "accepted" || p.status === "confirmed"))
      .reduce((sum, p) => {
        const lines = Array.isArray(p.pricing) ? (p.pricing as { qty?: number; price?: number }[]) : [];
        return sum + lines.reduce((s, l) => s + (l.qty ?? 0) * (l.price ?? 0), 0);
      }, 0);

    return {
      overall: build(flags),
      bySource,
      lost: flags.filter((f) => f.lost).length,
      avgDaysToWin,
      wonValue,
    };
  });

/* --------------------------------- admin --------------------------------- */

async function assertAdmin(context: { supabase: { rpc: Function }; userId: string }) {
  const { data: isAdmin } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!isAdmin) throw new Error("Admins only.");
  return true;
}

export interface AdminOverview {
  members: { total: number; active: number; admins: number };
  leads: { total: number; unassigned: number; last7: number; won: number; lost: number };
  bySource: { source: string; count: number }[];
  proposals: { total: number; sent: number; accepted: number };
  unassigned: { id: string; name: string; company: string; source: string; created_at: string }[];
  lastMetaSync: string | null;
}

export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminOverview> => {
    await assertAdmin(context as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [{ data: members }, { data: roles }, { data: leads }, { data: proposals }, { data: settings }] =
      await Promise.all([
        supabaseAdmin.from("crm_members").select("user_id, active"),
        supabaseAdmin.from("user_roles").select("user_id, role"),
        // Caller-scoped: the main admin's private records stay out of other admins' totals.
        context.supabase
          .from("crm_leads")
          .select("id, name, company, source, status, assigned_to, created_at")
          .order("created_at", { ascending: false }),
        context.supabase.from("crm_proposals").select("id, status"),
        supabaseAdmin.from("crm_integration_settings").select("key, value"),
      ]);

    const leadRows = leads ?? [];
    const weekAgo = Date.now() - 7 * 864e5;
    const sourceMap = new Map<string, number>();
    for (const l of leadRows) sourceMap.set(l.source, (sourceMap.get(l.source) ?? 0) + 1);

    return {
      members: {
        total: (members ?? []).length,
        active: (members ?? []).filter((m) => m.active).length,
        admins: (roles ?? []).filter((r) => r.role === "admin").length,
      },
      leads: {
        total: leadRows.length,
        unassigned: leadRows.filter((l) => !l.assigned_to).length,
        last7: leadRows.filter((l) => new Date(l.created_at).getTime() >= weekAgo).length,
        won: leadRows.filter((l) => l.status === "won").length,
        lost: leadRows.filter((l) => l.status === "lost").length,
      },
      bySource: Array.from(sourceMap, ([source, count]) => ({ source, count })).sort(
        (a, b) => b.count - a.count,
      ),
      proposals: {
        total: (proposals ?? []).length,
        sent: (proposals ?? []).filter((p) => p.status !== "draft").length,
        accepted: (proposals ?? []).filter((p) => (p.status === "accepted" || p.status === "confirmed")).length,
      },
      unassigned: leadRows
        .filter((l) => !l.assigned_to)
        .slice(0, 25)
        .map((l) => ({
          id: l.id,
          name: l.name,
          company: l.company,
          source: l.source,
          created_at: l.created_at,
        })),
      lastMetaSync:
        (settings ?? []).find((s) => s.key === "meta_leads_last_sync")?.value ?? null,
    };
  });

export const adminAssignLeads = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ leadIds: z.array(z.string().uuid()).min(1).max(200), userId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { data: updated, error } = await context.supabase
      .from("crm_leads")
      .update({ assigned_to: data.userId } as never)
      .in("id", data.leadIds)
      .select("id");
    if (error) throw new Error(error.message);
    return { ok: true, count: (updated ?? []).length };
  });

/** Count of new (untouched) doctor leads, for the sidebar badge. */
export const countNewDoctorLeads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { count } = await context.supabase
      .from("crm_leads")
      .select("id", { count: "exact", head: true })
      .contains("tags", [DOCTOR_TAG])
      .eq("status", "new");
    return { newCount: count ?? 0 };
  });

/** Adds the Doctor tag to an existing tag list when the lead looks like a doctor. */
export function withDoctorTag(
  tags: string[],
  input: Parameters<typeof isDoctorLead>[0],
) {
  if (!isDoctorLead(input) || tags.includes(DOCTOR_TAG)) return tags;
  return [...tags, DOCTOR_TAG];
}
