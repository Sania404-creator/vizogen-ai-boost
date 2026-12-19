import { type ReactNode, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, MessageCircle, Plus, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { parseExtraEmails } from "@/lib/extra-emails";
import { BILLING_ISSUERS, SOCIAL_MEDIA_TERMS, type BillingIssuer, type BillingTermsType } from "@/lib/social-media-terms";
import {
  listTemplates,
  saveProposal,
  sendProposal,
  sendProposalWhatsApp,
  type PricingLine,
  type Proposal,
} from "@/lib/proposals.functions";

/** Normalize a phone to a wa.me number (digits only, default country code 91). */
function toWhatsAppNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  return digits;
}
import { getLead, type Lead } from "@/lib/crm.functions";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function ProposalEditor({
  lead,
  trigger,
  onSent,
  proposal,
}: {
  lead: Pick<Lead, "id" | "name" | "company" | "email" | "phone">;
  trigger: ReactNode;
  onSent?: () => void;
  proposal?: Proposal;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [extraEmails, setExtraEmails] = useState("");
  const [issuer, setIssuer] = useState<BillingIssuer>(proposal?.issuer_name ?? "Vizogen");
  const [termsType, setTermsType] = useState<BillingTermsType>(proposal?.billing_terms_type ?? "general");
  const [savedId, setSavedId] = useState(proposal?.id);

  const fetchTemplates = useServerFn(listTemplates);
  const fetchLead = useServerFn(getLead);
  const contact = useQuery({
    queryKey: ["crm-lead", lead.id],
    queryFn: () => fetchLead({ data: { id: lead.id } }),
    enabled: open && !lead.phone,
  });
  const phone = lead.phone || contact.data?.lead.phone || "";
  const saveFn = useServerFn(saveProposal);
  const sendFn = useServerFn(sendProposal);
  const whatsAppFn = useServerFn(sendProposalWhatsApp);
  const save = useMutation({ mutationFn: saveFn }).mutateAsync;
  const send = useMutation({ mutationFn: sendFn }).mutateAsync;
  const sendWhatsApp = useMutation({ mutationFn: whatsAppFn }).mutateAsync;
  const templates = useQuery({ queryKey: ["crm-templates"], queryFn: () => fetchTemplates() });

  const [title, setTitle] = useState(proposal?.title ?? `Vizogen proposal for ${lead.company || lead.name}`);
  const [scope, setScope] = useState(proposal?.scope ?? "");
  const [deliverables, setDeliverables] = useState((proposal?.deliverables ?? []).join("\n"));
  const [pricing, setPricing] = useState<PricingLine[]>(proposal?.pricing?.length ? proposal.pricing : [{ item: "", qty: 1, price: 0 }]);
  const [currency, setCurrency] = useState<"INR" | "USD">(proposal?.currency === "USD" ? "USD" : "INR");
  const [notes, setNotes] = useState(proposal?.notes ?? "");
  const [terms, setTerms] = useState(
    proposal?.terms ?? "All fees are non-refundable. Invoices are payable in advance of each billing cycle.",
  );
  const [validUntil, setValidUntil] = useState(
    proposal?.valid_until ?? new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10),
  );
  const [subject, setSubject] = useState(`Your Vizogen proposal — ${lead.company || lead.name}`);
  const [message, setMessage] = useState(
    `Hi ${lead.name},\n\nThanks for your time. Here is the Vizogen proposal we discussed, covering scope, deliverables and pricing.\n\nOpen the link below to review it. Happy to walk you through it on a quick call.\n\nBest,\nVizogen Sales Team`,
  );
  const [templateId, setTemplateId] = useState("");

  const applyTemplate = (id: string) => {
    setTemplateId(id);
    const t = (templates.data ?? []).find((x) => x.id === id);
    if (!t) return;
    setScope(t.scope);
    setDeliverables(t.deliverables.join("\n"));
    setPricing(t.pricing.length ? t.pricing : [{ item: "", qty: 1, price: 0 }]);
    setNotes(t.notes);
    setTerms(t.terms);
    setTermsType("general");
  };

  const total = pricing.reduce((sum, l) => sum + l.qty * l.price, 0);
  const symbol = currency === "INR" ? "₹" : "$";
  const refresh = () => {
    for (const key of ["crm-proposals", "crm-lead", "crm-leads", "crm-dashboard", "crm-sales-dashboard"]) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
  };

  const submit = async (sendNow: boolean) => {
    if (sendNow && !lead.email) {
      toast.error("This lead has no email address. Add one first.");
      return;
    }
    const extra = parseExtraEmails(extraEmails);
    if (sendNow && extra.invalid.length) {
      toast.error(`Please check these email addresses: ${extra.invalid.join(", ")}`);
      return;
    }
    if (extra.list.length > 5) {
      toast.error("You can add up to 5 additional email addresses.");
      return;
    }
    setBusy(true);
    try {
      const savedProposal = await save({
        data: {
          ...(savedId ? { id: savedId } : {}),
          kind: proposal?.kind === "billing" ? "billing" : "proposal",
          leadId: lead.id,
          templateId: templateId || "",
          title,
          clientName: lead.name,
          clientCompany: lead.company,
          clientEmail: lead.email,
          scope,
          deliverables: deliverables
            .split("\n")
            .map((d) => d.trim())
            .filter(Boolean),
          pricing: pricing.filter((l) => l.item.trim()),
          currency,
          notes,
          terms,
          issuerName: issuer,
          billingTermsType: termsType,
          validUntil,
        },
      });
      setSavedId(savedProposal.id);
      refresh();
      if (sendNow) {
        await send({
          data: {
            id: savedProposal.id,
            subject,
            message,
            cc: extra.list,
          },
        });
        toast.success("Proposal sent successfully", {
          description: `Sent to ${[lead.email, ...extra.list].join(", ")}.`,
        });
      } else {
        toast.success("Proposal saved", { description: "Your proposal has been saved as a draft." });
      }
      setOpen(false);
      onSent?.();
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the proposal.");
    } finally {
      setBusy(false);
    }
  };

  const submitWhatsApp = async () => {
    if (!phone) {
      toast.error("This lead has no phone number. Add one first.");
      return;
    }
    setBusy(true);
    try {
      const savedProposal = await save({
        data: {
          ...(savedId ? { id: savedId } : {}),
          kind: proposal?.kind === "billing" ? "billing" : "proposal",
          leadId: lead.id,
          templateId: templateId || "",
          title,
          clientName: lead.name,
          clientCompany: lead.company,
          clientEmail: lead.email || "",
          scope,
          deliverables: deliverables
            .split("\n")
            .map((d) => d.trim())
            .filter(Boolean),
          pricing: pricing.filter((l) => l.item.trim()),
          currency,
          notes,
          terms,
          issuerName: issuer,
          billingTermsType: termsType,
          validUntil,
        },
      });
      setSavedId(savedProposal.id);
      refresh();
      const { link } = await sendWhatsApp({ data: { id: savedProposal.id } });
      const text = encodeURIComponent(
        `Hi ${lead.name}, thanks for your interest in Vizogen. Here is your proposal "${title}" — tap the link to review scope, deliverables and pricing:\n\n${link}\n\nValid until ${validUntil}. Happy to walk you through it on a quick call.\n\n— Vizogen Sales Team`,
      );
      window.open(`https://wa.me/${toWhatsAppNumber(phone)}?text=${text}`, "_blank");
      toast.success("Proposal ready to share", { description: "WhatsApp is opening with your proposal link." });
      setOpen(false);
      onSent?.();
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send on WhatsApp.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => {
      if (busy) return;
      if (value && proposal) {
        setSavedId(proposal.id);
        setTitle(proposal.title);
        setScope(proposal.scope);
        setDeliverables((proposal.deliverables ?? []).join("\n"));
        setPricing(proposal.pricing?.length ? proposal.pricing : [{ item: "", qty: 1, price: 0 }]);
        setCurrency(proposal.currency === "USD" ? "USD" : "INR");
        setNotes(proposal.notes);
        setTerms(proposal.terms);
        setIssuer(proposal.issuer_name);
        setTermsType(proposal.billing_terms_type);
        setValidUntil(proposal.valid_until ?? new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10));
      }
      setOpen(value);
    }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{proposal ? "Edit proposal" : "Vizogen proposal"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {proposal ? <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">Update the services, details or amounts below, then save or resend. Signed documents are preserved as a separate version.{proposal.change_request ? ` Client requested: ${proposal.change_request}` : ""}</p> : null}
          <div className="space-y-1.5">
            <Label htmlFor="proposal-issuer">Issued by</Label>
            <Select value={issuer} onValueChange={(value) => { if (value === "Vizogen" || value === "NG Marketing Solution") setIssuer(value); }}>
              <SelectTrigger id="proposal-issuer"><SelectValue /></SelectTrigger>
              <SelectContent>{BILLING_ISSUERS.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Start from a template</Label>
              <Select value={templateId} onValueChange={applyTemplate}>
                <SelectTrigger>
                  <SelectValue placeholder="Blank proposal" />
                </SelectTrigger>
                <SelectContent>
                  {(templates.data ?? []).map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Valid until</Label>
              <Input
                aria-label="Valid until"
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Proposal title</Label>
            <Input aria-label="Proposal title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label>Project scope</Label>
            <Textarea aria-label="Project scope" rows={3} value={scope} onChange={(e) => setScope(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label>Deliverables (one per line)</Label>
            <Textarea
              aria-label="Deliverables"
              rows={4}
              value={deliverables}
              onChange={(e) => setDeliverables(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Pricing</Label>
              <Select value={currency} onValueChange={(v) => setCurrency(v as "INR" | "USD")}>
                <SelectTrigger className="w-24">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="INR">INR ₹</SelectItem>
                  <SelectItem value="USD">USD $</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {pricing.map((line, i) => (
              <div key={i} className="flex gap-2">
                <Input
                  aria-label={`Service ${i + 1}`}
                  value={line.item}
                  placeholder="Item / package"
                  onChange={(e) =>
                    setPricing(pricing.map((l, j) => (j === i ? { ...l, item: e.target.value } : l)))
                  }
                />
                <Input
                  aria-label={`Quantity ${i + 1}`}
                  type="number"
                  min={1}
                  value={line.qty}
                  className="w-20"
                  onChange={(e) =>
                    setPricing(
                      pricing.map((l, j) =>
                        j === i ? { ...l, qty: Number(e.target.value) || 1 } : l,
                      ),
                    )
                  }
                />
                <Input
                  aria-label={`Amount ${i + 1}`}
                  type="number"
                  min={0}
                  value={line.price}
                  className="w-28"
                  onChange={(e) =>
                    setPricing(
                      pricing.map((l, j) =>
                        j === i ? { ...l, price: Number(e.target.value) || 0 } : l,
                      ),
                    )
                  }
                />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setPricing(pricing.filter((_, j) => j !== i))}
                  aria-label="Remove line"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPricing([...pricing, { item: "", qty: 1, price: 0 }])}
              >
                <Plus className="size-4" /> Add line
              </Button>
              <p className="text-sm font-semibold text-foreground">
                Total {symbol}
                {total.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Custom notes</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Terms</Label>
            <Select value={termsType} onValueChange={(value) => {
              if (value !== "general" && value !== "social_media") return;
              setTermsType(value);
              setTerms(value === "social_media" ? SOCIAL_MEDIA_TERMS : "All fees are non-refundable. Invoices are payable in advance of each billing cycle.");
            }}>
              <SelectTrigger aria-label="Proposal terms template"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="general">General services</SelectItem><SelectItem value="social_media">Social media services — 50% advance</SelectItem></SelectContent>
            </Select>
            <Textarea rows={2} value={terms} onChange={(e) => setTerms(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label>Additional email addresses (optional)</Label>
            <Input aria-label="Additional email addresses" placeholder="accounts@client.com, owner@client.com" value={extraEmails} onChange={(e) => setExtraEmails(e.target.value)} />
            <p className="text-xs text-muted-foreground">Separate multiple addresses with commas. Up to 5.</p>
          </div>
          <div className="rounded-xl border border-border bg-muted/40 p-4">
            <p className="text-sm font-semibold text-foreground">Email to {lead.email || "—"}</p>
            <div className="mt-3 space-y-3">
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
              <Textarea rows={6} value={message} onChange={(e) => setMessage(e.target.value)} />
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" disabled={busy} onClick={() => submit(false)}>
            {proposal ? "Save changes" : "Save draft"}
          </Button>
          <Button
            variant="outline"
            disabled={busy || !phone}
            onClick={submitWhatsApp}
            className="border-emerald-500/50 text-emerald-600 hover:bg-emerald-500/10"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <MessageCircle className="size-4" />}
            WhatsApp
          </Button>
          <Button disabled={busy} onClick={() => submit(true)} className="gradient-brand text-white">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} {proposal ? "Save & resend" : "Send proposal"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
