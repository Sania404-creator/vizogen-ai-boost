import { test } from "node:test";
import assert from "node:assert/strict";
import { API_PRODUCTS, API_PRICE_START, PRICE_CYCLE, UPI_ID, increasingWeeklyPrice, priceForWeek, upiLink } from "./config";

test("API Buy Now payments use the requested UPI account and exact product prices", () => {
  assert.equal(UPI_ID, "ngmarketingsolution@idfcbank");
  const review = API_PRODUCTS.find((product) => product.slug === "google-review-api");
  assert.equal(review?.fixedPrice, 4999);
  for (const amount of [...PRICE_CYCLE, 4999, 5733, 4856]) {
    const link = new URL(upiLink(amount, "API purchase"));
    assert.equal(link.protocol, "upi:");
    assert.equal(link.searchParams.get("pa"), "ngmarketingsolution@idfcbank");
    assert.equal(link.searchParams.get("am"), amount.toFixed(2));
    assert.equal(link.searchParams.get("cu"), "INR");
  }
});

test("Google Cloud API starts at 5733 and increases weekly without exceeding 20%", () => {
  assert.equal(API_PRODUCTS.find((p) => p.slug === "google-cloud-api")?.startingPrice, 5733);
  const week = 7 * 24 * 60 * 60 * 1000;
  for (const [weeks, expected] of [[0, 5733], [1, 6019], [2, 6306], [3, 6592], [4, 6879], [100, 6879]]) {
    const amount = increasingWeeklyPrice(5733, API_PRICE_START + weeks! * week);
    assert.equal(amount, expected);
    assert.ok(amount <= 5733 * 1.2);
    assert.equal(new URL(upiLink(amount, "Google Cloud API")).searchParams.get("am"), amount.toFixed(2));
  }
  assert.equal(increasingWeeklyPrice(5733, API_PRICE_START - week), 5733);
  assert.equal(increasingWeeklyPrice(5733, API_PRICE_START + week - 1), 5733);
});

test("Claude API starts at 4856 and increases weekly without exceeding 20%", () => {
  assert.equal(API_PRODUCTS.find((p) => p.slug === "claude-api")?.startingPrice, 4856);
  const week = 7 * 24 * 60 * 60 * 1000;
  for (const [weeks, expected] of [[0, 4856], [1, 5098], [2, 5341], [3, 5584], [4, 5827], [100, 5827]]) {
    const amount = increasingWeeklyPrice(4856, API_PRICE_START + weeks! * week);
    assert.equal(amount, expected);
    assert.ok(amount <= 4856 * 1.2);
    assert.equal(new URL(upiLink(amount, "Claude API")).searchParams.get("am"), amount.toFixed(2));
  }
});

test("WhatsApp price still starts at 6734 and changes after seven days", () => {
  assert.equal(priceForWeek(1000, 1000), 6734);
  assert.equal(priceForWeek(1000, 1000 + 7 * 24 * 60 * 60 * 1000), 8536);
});