import type { BillingCycle } from "./pricing-data";

export const STARTER_PAYMENT_BUTTON_ID = "pl_UAfANMt5dBxISo";

// This hosted button was verified to charge INR 14,999, not the quarterly price.
export function starterCheckoutButton(cycle: BillingCycle, buttonId: string): string | null {
  return cycle === "yearly" ? buttonId : null;
}