import type { BillingCycle } from "./pricing-data";

// This hosted button was verified to charge INR 14,999, not the quarterly price.
export function starterCheckoutButton(cycle: BillingCycle, buttonId: string): string | null {
  return cycle === "yearly" ? buttonId : null;
}