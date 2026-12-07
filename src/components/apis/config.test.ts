import { test } from "node:test";
import assert from "node:assert/strict";
import { API_PRODUCTS, PRICE_CYCLE, UPI_ID, priceForWeek, upiLink } from "./config";

test("API payments and QR payloads use the requested UPI account and exact product prices", () => {
  assert.equal(UPI_ID, "ngmarketingsolution@idfcbank");
  const review = API_PRODUCTS.find((product) => product.slug === "google-review-api");
  assert.equal(review?.fixedPrice, 4999);
  for (const amount of [...PRICE_CYCLE, 4999]) {
    const link = new URL(upiLink(amount, "API purchase"));
    assert.equal(link.protocol, "upi:");
    assert.equal(link.searchParams.get("pa"), "ngmarketingsolution@idfcbank");
    assert.equal(link.searchParams.get("am"), amount.toFixed(2));
    assert.equal(link.searchParams.get("cu"), "INR");
  }
});

test("WhatsApp price still starts at 6734 and changes after seven days", () => {
  assert.equal(priceForWeek(1000, 1000), 6734);
  assert.equal(priceForWeek(1000, 1000 + 7 * 24 * 60 * 60 * 1000), 8536);
});