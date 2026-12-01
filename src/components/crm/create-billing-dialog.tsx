import { type ReactNode, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, MessageCircle, Plus, Save, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { parseExtraEmails } from "@/lib/extra-emails";
import { BILLING_ISSUERS, SOCIAL_MEDIA_TERMS, socialMediaPayment, type BillingIssuer, type BillingTermsType } from "@/lib/social-media-terms";
import {
  saveProposal,
  sendProposal,
  sendProposalWhatsApp,
  type PricingLine,
} from "@/lib/proposals.functions";
import { listLeads, type Lead } from "@/lib/crm.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

function toWa(phone: string) {
  const d = phone.replace(/\D/g, "");
  return d.length === 10 ? `91${d}` : d;
}

const plusDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

export function CreateBillingDialog({
  lead: fixedLead,
  trigger,
  onDone,
}: {
  lead?: Lead;
  trigger: ReactNode;
  onDone?: () => void;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [extraEmails, setExtraEmails] = useState("");
  const fetchLeads = useServerFn(listLeads);
  const save = useServerFn(saveProposal);
  const send = useServerFn(sendProposal);
  const sendWa = useServerFn(sendProposalWhatsApp);

  const leads = useQuery({
    queryKey: ["crm-leads-billing-picker"],
    queryFn: () => fetchLeads({ data: {} }),
    enabled: open && !fixedLead,
  });

  const [leadId, setLeadId] = useState(fixedLead?.id ?? "");
  const lead = fixedLead ?? (leads.data ?? []).find((l) => l.id === leadId);
  const [clientName, setClientName] = useState(fixedLead?.name ?? "");
  const [company, setCompany] = useState(fixedLead?.company ?? "");
  const [email, setEmail] = useState(fixedLead?.email ?? "");
  const [phone, setPhone] = useState(fixedLead?.phone ?? "");
  const [items, setItems] = useState<PricingLine[]>([{ item: "", qty: 1, price: 0 }]);
  const [notes, setNotes] = useState("");
  const [issuer, setIssuer] = useState<BillingIssuer>("NG Marketing Solution");
  const [termsType, setTermsType] = useState<BillingTermsType>("general");
  const [terms, setTerms] = useState("All fees are non-refundable.");
  const [validUntil, setValidUntil] = useState(plusDays(14));

  const [billId, setBillId] = useState<string | undefined>();
  const reset = () => {
    setBillId(undefined);
    setLeadId(fixedLead?.id ?? "");
    setClientName(fixedLead?.name ?? "");
    setCompany(fixedLead?.company ?? "");
    setEmail(fixedLead?.email ?? "");
    setPhone(fixedLead?.phone ?? "");
    setItems([{ item: "", qty: 1, price: 0 }]);
    setNotes("");
    setIssuer("NG Marketing Solution");
    setTermsType("general");
    setTerms("All fees are non-refundable.");
    setExtraEmails("");
    setValidUntil(plusDays(14));
  };

  const total = useMemo(() => items.reduce((s, l) => s + l.qty * l.price, 0), [items]);

  const pickLead = (id: string) => {
    setLeadId(id);
    const l = (leads.data ?? []).find((x) => x.id === id);
    if (l) {
      setClientName(l.name);
      setCompany(l.company ?? "");
      setEmail(l.email ?? "");
      setPhone(l.phone ?? "");
    }
  };

  const setItem = (i: number, patch: Partial<PricingLine>) =>
    setItems((arr) => arr.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  const refresh = () => {
    for (const k of ["crm-proposals", "crm-lead", "crm-sales-dashboard", "crm-leads", "crm-activities"])
      void qc.invalidateQueries({ queryKey: [k] });
    onDone?.();
  };

  async function persist() {
    if (!lead) throw new Error("Please select a lead.");
    const pricing = items.filter((l) => l.item.trim());
    if (!pricing.length) throw new Error("Please add at least one line item.");
    if (clientName.trim().length < 2) throw new Error("Please enter the client name.");
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new Error("Please enter a valid email address.");
    const saved = await save({
      data: {
        id: billId,
        leadId: lead.id,
        title: `Bill for ${company || clientName}`,
        clientName,
        clientCompany: company,
        clientEmail: email,
        scope: "",
        deliverables: [],
        pricing,
        currency: "INR",
        notes,
        terms,
        issuerName: issuer,
        billingTermsType: termsType,
        validUntil,
        kind: "billing",
      },
    });
    setBillId(saved.id);
    return saved;
  }

  async function run(mode: "draft" | "email" | "wa") {
    const extra = parseExtraEmails(extraEmails);
    if (mode === "email" && extra.invalid.length) {
      toast.error(`Please check these email addresses: ${extra.invalid.join(", ")}`);
      return;
    }
    if (extra.list.length > 5) {
      toast.error("You can add up to 5 additional email addresses.");
      return;
    }
    setBusy(true);
    try {
      const bill = await persist();
      if (mode === "email") {
        await send({
          data: {
            id: bill.id,
            subject: `Your bill from ${issuer}`,
            message: `Dear ${clientName},\n\nPlease find your bill from ${issuer} attached. Kindly review the services and payment terms, digitally sign, and complete the payment as agreed using the secure link below.`,
            cc: extra.list,
          },
        });
        toast.success("Bill sent successfully", { description: `Delivered to ${[email, ...extra.list].join(", ")}.` });
      } else if (mode === "wa") {
        const { link } = await sendWa({ data: { id: bill.id } });
        const text = encodeURIComponent(
          `Dear ${clientName}, your bill from ${issuer} for ₹${total.toLocaleString("en-IN")} is ready. Please review the services and payment terms and digitally sign using the link below:\n\n${link}\n\nRegards,\n${issuer}`,
        );
        window.open(`https://wa.me/${toWa(phone)}?text=${text}`, "_blank");
        toast.success("Bill ready to share", { description: "WhatsApp is opening with your bill link." });
      } else toast.success("Bill saved", { description: "Your bill has been saved as a draft." });
      setOpen(false);
      reset();
      refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      toast.error(msg && !msg.trim().startsWith("[") ? msg : "We couldn't create the bill. Please review the details and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { if (billId) refresh(); reset(); } }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Billing</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="bill-issuer">Billed by</Label>
            <Select value={issuer} onValueChange={(value) => { if (value === "Vizogen" || value === "NG Marketing Solution") setIssuer(value); }}>
              <SelectTrigger id="bill-issuer"><SelectValue /></SelectTrigger>
              <SelectContent>{BILLING_ISSUERS.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {!fixedLead ? (
            <div className="space-y-1.5">
              <Label>Lead</Label>
              <Select value={leadId} onValueChange={pickLead}>
                <SelectTrigger>
                  <SelectValue placeholder={leads.isLoading ? "Loading..." : "Select a lead"} />
                </SelectTrigger>
                <SelectContent>
                  {(leads.data ?? []).map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.name}
                      {l.company ? ` — ${l.company}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label>Client name</Label><Input value={clientName} onChange={(e) => setClientName(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Company</Label><Input value={company} onChange={(e) => setCompany(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Phone</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          </div>
          <div className="space-y-2">
            <Label>Services</Label>
            {items.map((l, i) => (
              <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_70px_110px_auto]">
                <Input aria-label={`Service ${i + 1}`} className="col-span-3 sm:col-span-1" maxLength={160} placeholder="Service name / description" value={l.item} onChange={(e) => setItem(i, { item: e.target.value })} />
                <Input aria-label={`Quantity ${i + 1}`} type="number" min={1} max={999} value={l.qty} onChange={(e) => setItem(i, { qty: Math.max(1, Number(e.target.value) || 1) })} />
                <Input aria-label={`Rate ${i + 1}`} type="number" min={0} step="0.01" placeholder="Rate ₹" value={l.price || ""} onChange={(e) => setItem(i, { price: Math.max(0, Number(e.target.value) || 0) })} />
                <Button aria-label={`Remove service ${i + 1}`} type="button" variant="ghost" size="icon" disabled={items.length === 1} onClick={() => setItems((a) => a.filter((_, idx) => idx !== i))}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" disabled={items.length >= 30} onClick={() => setItems((a) => [...a, { item: "", qty: 1, price: 0 }])}>
              <Plus className="size-4" /> Add service
            </Button>
            <p className="text-right text-lg font-semibold text-foreground">Total: ₹{total.toLocaleString("en-IN")}</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="bill-terms-type">Terms &amp; Conditions</Label>
            <Select value={termsType} onValueChange={(value) => {
              if (value !== "general" && value !== "social_media") return;
              setTermsType(value);
              setTerms(value === "social_media" ? SOCIAL_MEDIA_TERMS : "All fees are non-refundable.");
            }}>
              <SelectTrigger id="bill-terms-type"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="general">General services</SelectItem><SelectItem value="social_media">Social media services — 50% advance</SelectItem></SelectContent>
            </Select>
            <Textarea aria-label="Billing terms and conditions" rows={6} maxLength={6000} value={terms} onChange={(e) => setTerms(e.target.value)} />
            {termsType === "social_media" ? <p className="text-sm font-medium text-foreground">50% advance: ₹{socialMediaPayment(total, new Date().toISOString()).advance.toLocaleString("en-IN")} · Work starts after advance payment is received.</p> : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label>Valid till</Label><Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} /></div>
          </div>
          <div className="space-y-1.5">
            <Label>Additional email addresses (optional)</Label>
            <Input placeholder="accounts@client.com, owner@client.com" value={extraEmails} onChange={(e) => setExtraEmails(e.target.value)} />
            <p className="text-xs text-muted-foreground">Separate multiple addresses with commas. Up to 5.</p>
          </div>
          <div className="space-y-1.5"><Label>Notes (optional)</Label><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
        </div>
        <DialogFooter className="flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={() => run("draft")}><Save className="size-4" /> Save as Draft</Button>
          <Button variant="outline" disabled={busy || !phone} onClick={() => run("wa")}><MessageCircle className="size-4" /> WhatsApp</Button>
          <Button className="gradient-brand text-white" disabled={busy || !email.trim()} onClick={() => run("email")}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Create & Send
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
