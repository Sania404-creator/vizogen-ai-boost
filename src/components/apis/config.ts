import { UPI_ID } from "@/lib/billing";
export { UPI_ID };
export const PRICE_CYCLE = [6734, 8536, 8943, 9456, 6201];
const WEEK = 7 * 24 * 60 * 60 * 1000;
// Shared weekly schedule starts on 29 December 2026, midnight IST.
export const API_PRICE_START = Date.parse("2026-12-29T00:00:00+05:30");

export type ApiProduct = { slug: "whatsapp-api" | "google-review-api" | "google-cloud-api" | "claude-api"; name: string; short: string; features: string[]; fixedPrice?: number; startingPrice?: number; green?: boolean };
export const API_PRODUCTS: ApiProduct[] = [
  { slug: "whatsapp-api", name: "WhatsApp API", short: "Official WhatsApp Business API — broadcasts, chatbots, templates aur automation.",
    features: ["Bulk broadcast messages", "Chatbot & auto-replies", "Template message approval", "Webhook + REST access", "Green-tick support"], green: true },
  { slug: "google-review-api", name: "Google Review API", short: "Google reviews fetch karo, AI replies bhejo aur review widgets apni site par lagao.",
    features: ["Fetch all Google reviews", "AI auto-reply to reviews", "Review widget for website", "Rating analytics", "Webhook on new review"], fixedPrice: 4999 },
  { slug: "google-cloud-api", name: "Google Cloud API", short: "Explore Google Cloud API access for your business applications.",
    features: ["Starting price: ₹5,733", "Pay through your preferred UPI app"], startingPrice: 5733 },
  { slug: "claude-api", name: "Claude API", short: "Explore Claude API access for your AI-powered applications.",
    features: ["Starting price: ₹4,856", "Pay through your preferred UPI app"], startingPrice: 4856 },
];

/** First visit = 6734; price changes every 7 days through PRICE_CYCLE. */
export function priceForWeek(firstSeen: number, now: number) {
  const idx = Math.max(0, Math.floor((now - firstSeen) / WEEK)) % PRICE_CYCLE.length;
  return PRICE_CYCLE[idx] ?? 6734;
}
/** Increase by five percentage points per week; never compound or exceed 20%. */
export function increasingWeeklyPrice(basePrice: number, now: number) {
  const weeks = Math.max(0, Math.floor((now - API_PRICE_START) / WEEK));
  const percent = Math.min(20, weeks * 5);
  return Math.floor(basePrice * (100 + percent) / 100);
}
export function upiLink(amount: number, note: string) {
  const params = new URLSearchParams({ pa: UPI_ID, pn: "NG Marketing Solution", am: amount.toFixed(2), cu: "INR", tn: note });
  return `upi://pay?${params.toString()}`;
}
