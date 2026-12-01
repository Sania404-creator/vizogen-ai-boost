import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { BILLING_ISSUERS, SOCIAL_MEDIA_ADVANCE_PERCENT, SOCIAL_MEDIA_PAYMENT_DAYS, socialMediaPayment } from "./social-media-terms";
import { billingTotals } from "./billing";

describe("social media billing rules", () => {
  test("requires a 50% advance and preserves the remaining half", () => {
    assert.equal(SOCIAL_MEDIA_ADVANCE_PERCENT, 50);
    const payment = socialMediaPayment(14999, "2026-12-01T00:00:00.000Z");
    assert.equal(payment.advance, 7499.5);
    assert.equal(payment.balance, 7499.5);
  });
  test("sets the advance deadline seven calendar days after billing", () => {
    assert.equal(SOCIAL_MEDIA_PAYMENT_DAYS, 7);
    assert.equal(socialMediaPayment(10000, "2026-12-28T10:00:00.000Z").dueAt, "2027-01-04T10:00:00.000Z");
  });
  test("allows NG Marketing Solution as the billing issuer", () => {
    assert.equal(BILLING_ISSUERS.includes("NG Marketing Solution"), true);
  });
  test("calculates custom services without adding tax", () => {
    assert.equal(billingTotals([{ item: "Social media management", qty: 1, price: 12000 }, { item: "Custom video editing", qty: 3, price: 1500 }]).total, 16500);
  });
});