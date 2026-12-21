import { test } from "node:test";
import assert from "node:assert/strict";
import { WA } from "./config";
import { monthlyPrice } from "./kit";

test("WhatsApp plans show the monthly price for quarterly and yearly billing", () => {
  const starter = WA.pricing.plans.find((p) => p.name === "Starter")!;
  assert.equal(monthlyPrice(starter, false), 1499);
  assert.equal(monthlyPrice(starter, true), 1250);
});
