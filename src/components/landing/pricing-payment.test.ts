import { test } from "node:test";
import assert from "node:assert/strict";
import { starterCheckoutButton } from "./pricing-payment";

test("uses the supplied Razorpay button for yearly Starter", () => {
  assert.equal(starterCheckoutButton("yearly", "pl_UAfANMt5dBxISo"), "pl_UAfANMt5dBxISo");
});

test("does not use the yearly payment button for quarterly Starter", () => {
  assert.equal(starterCheckoutButton("quarterly", "pl_UAfANMt5dBxISo"), null);
});