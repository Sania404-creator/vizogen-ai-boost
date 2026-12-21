import { test } from "node:test";
import assert from "node:assert/strict";
import { planBillingNote, planMonthlyPrice, plans } from "./pricing-data";

const starter = plans.find((p) => p.name === "Starter")!;

test("quarterly shows the per-month price with the 3-month charge underneath", () => {
  assert.equal(planMonthlyPrice(starter, "quarterly", "INR"), "₹1,333");
  assert.equal(planBillingNote(starter, "quarterly", "INR"), "₹3,999 billed every 3 months");
});

test("yearly shows the per-month price with the yearly charge underneath", () => {
  assert.equal(planMonthlyPrice(starter, "yearly", "INR"), "₹1,250");
  assert.equal(planBillingNote(starter, "yearly", "INR"), "₹14,999 billed yearly");
});
