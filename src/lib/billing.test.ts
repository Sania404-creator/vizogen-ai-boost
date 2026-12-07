import { test } from "node:test";
import assert from "node:assert/strict";
import { UPI_ID, upiPayLink } from "./billing";

test("CRM payment links use the NG Marketing Solution UPI account with the exact bill amount", () => {
  assert.equal(UPI_ID, "ngmarketingsolution@idfcbank");
  const link = new URL(upiPayLink(14999.5, "BILL-001"));
  assert.equal(link.protocol, "upi:");
  assert.equal(link.searchParams.get("pa"), "ngmarketingsolution@idfcbank");
  assert.equal(link.searchParams.get("am"), "14999.50");
  assert.equal(link.searchParams.get("cu"), "INR");
});