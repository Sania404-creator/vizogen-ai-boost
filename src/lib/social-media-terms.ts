/** Shared, editable service terms; payment receipt remains a manual team check. */
export const BILLING_ISSUERS = ["Vizogen", "NG Marketing Solution"] as const;
export type BillingIssuer = (typeof BILLING_ISSUERS)[number];
export type BillingTermsType = "general" | "social_media";
export const SOCIAL_MEDIA_ADVANCE_PERCENT = 50;
export const SOCIAL_MEDIA_PAYMENT_DAYS = 7;

export const SOCIAL_MEDIA_TERMS_SECTIONS = [
  { title: "Scope of services", text: "Only the platforms, services, deliverables, quantities and service period listed in the accepted bill/proposal are included. Additional services or changes require written approval and a separate quotation." },
  { title: "Advance payment and commencement", text: "A 50% advance payment is due within 7 calendar days of the bill date. Work will start only after the advance has been received and the required information and account access have been supplied. Payment or access delays may postpone the agreed start date." },
  { title: "Balance payment", text: "The remaining 50% is due before final delivery or completion of the agreed service period, unless a different schedule is agreed in writing. Overdue payments may pause further work or delivery." },
  { title: "Client information and account access", text: "The client must provide accurate business details, brand assets, offers, and necessary account permissions. Account ownership remains with the client; passwords should not be shared where secure role-based access is available." },
  { title: "Content approval and revisions", text: "Content and campaigns require client approval before publication unless written publishing authorization is provided. Revisions are limited to the agreed scope; additional rounds, new concepts or changes after approval may be quoted separately. Approval delays move the publishing schedule." },
  { title: "Advertising and third-party costs", text: "Advertising spend, paid tools, stock assets, influencer fees, production, travel and other third-party costs are not included unless expressly listed. Paid campaigns start only after the relevant budget and approvals are received." },
  { title: "Performance and platform policies", text: "No specific number of followers, leads, sales, reach or engagement is guaranteed. Results depend on budget, offers, audience, competition and platform algorithms. All content and campaigns must comply with applicable laws and platform policies; platform outages or restrictions are outside our control." },
  { title: "Rights and confidentiality", text: "The client confirms they have permission to use supplied material and claims. Rights to final paid-for deliverables transfer after full payment, subject to third-party licences. Internal tools, templates and working files are excluded unless agreed. Confidential information and account access will be used only to deliver the services." },
  { title: "Cancellation and refunds", text: "Payments are non-refundable once the agreed work has started, except where required by applicable law or for a verified duplicate or erroneous charge. Cancellation must be requested in writing; completed work and approved third-party expenses remain payable. Future work or renewals require the agreed payment schedule." },
  { title: "Acceptance and disputes", text: "By accepting and digitally signing the bill/proposal, the client agrees to its listed scope, pricing and these service terms. Any variation must be agreed in writing. Indian law applies, with disputes subject to the courts in Rajkot, Gujarat, subject to applicable law. Contact: info.vizogen@gmail.com or +91 84889 18358." },
] as const;

export const SOCIAL_MEDIA_TERMS = SOCIAL_MEDIA_TERMS_SECTIONS.map(
  (section, i) => `${i + 1}. ${section.title}\n${section.text}`,
).join("\n\n");

export function socialMediaPayment(total: number, billDate: string) {
  const advance = Math.round(total * SOCIAL_MEDIA_ADVANCE_PERCENT) / 100;
  const date = new Date(billDate);
  date.setUTCDate(date.getUTCDate() + SOCIAL_MEDIA_PAYMENT_DAYS);
  return { advance, balance: Math.round((total - advance) * 100) / 100, dueAt: date.toISOString() };
}