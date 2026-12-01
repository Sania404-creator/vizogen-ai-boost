import { describe, expect, test } from "bun:test";
import { BILLING_ISSUERS, SOCIAL_MEDIA_ADVANCE_PERCENT, SOCIAL_MEDIA_PAYMENT_DAYS, socialMediaPayment } from "./social-media-terms";
import { billingTotals } from "./billing";

describe("social media billing rules", () => {
  test("requires a 50% advance and preserves the remaining half", () => {
    expect(SOCIAL_MEDIA_ADVANCE_PERCENT).toBe(50);
    const payment = socialMediaPayment(14999, "2026-12-01T00:00:00.000Z");
    expect(payment.advance).toBe(7499.5);
    expect(payment.balance).toBe(7499.5);
  });
  test("sets the advance deadline seven calendar days after billing", () => {
    expect(SOCIAL_MEDIA_PAYMENT_DAYS).toBe(7);
    expect(socialMediaPayment(10000, "2026-12-28T10:00:00.000Z").dueAt).toBe("2027-01-04T10:00:00.000Z");
  });
  test("allows NG Marketing Solution as the billing issuer", () => {
    expect(BILLING_ISSUERS.includes("NG Marketing Solution")).toBe(true);
  });
  test("calculates custom services without adding tax", () => {
    expect(billingTotals([{ item: "Social media management", qty: 1, price: 12000 }, { item: "Custom video editing", qty: 3, price: 1500 }]).total).toBe(16500);
  });
});