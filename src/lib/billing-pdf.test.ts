import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { renderBillingPdf, type BillingDoc } from "./billing-pdf.server";

const base: Omit<BillingDoc, "issuerName"> = {
  billingTermsType: "social_media",
  billingNumber: "VZ-TEST-1",
  title: "Social media management",
  clientName: "Test Client",
  clientCompany: "Test Co",
  clientEmail: "client@example.com",
  scope: "",
  pricing: [{ item: "Service", qty: 1, price: 10000 }],
  currency: "INR",
  notes: "",
  terms: "",
  validUntil: null,
  createdAt: "2026-12-30T00:00:00.000Z",
};

test("NG Marketing Solution bills carry the company logo; Vizogen bills do not", async () => {
  const ng = await renderBillingPdf({ ...base, issuerName: "NG Marketing Solution" });
  const vz = await renderBillingPdf({ ...base, issuerName: "Vizogen" });
  if (process.env["PDF_OUT"]) writeFileSync(process.env["PDF_OUT"], ng);
  // Both PDFs hold the UPI QR image; only the NG bill adds the logo.
  const images = (b: Uint8Array) => Buffer.from(b).toString("latin1").split("/Subtype /Image").length - 1;
  assert.equal(images(ng), images(vz) + 1);
});
