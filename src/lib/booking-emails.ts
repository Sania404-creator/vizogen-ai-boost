export function formatSlot(slotDate: string, slotTime: string) {
  const [y, m, d] = slotDate.split("-").map(Number);
  const date = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  const label = date.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${label} at ${slotTime} IST`;
}

type Booking = {
  name: string;
  email: string;
  phone: string;
  businessName: string;
  note?: string;
};

export type DemoProduct = "gmb" | "whatsapp";

const esc = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const wrap = (inner: string, product: DemoProduct) => {
  const wa = product === "whatsapp";
  return `
<div style="font-family:Arial,Helvetica,sans-serif;background:#ffffff;padding:24px;color:#14161F">
  <div style="max-width:560px;margin:0 auto${wa ? ";border-top:4px solid #16A34A;padding-top:16px" : ""}">
    <div style="font-size:20px;font-weight:700;color:${wa ? "#16A34A" : "#14161F"}">${wa ? "Vizogen · WhatsApp Marketing" : "Vizogen"}</div>
    ${inner}
    <p style="margin-top:28px;font-size:12px;color:#8a8f9c">
      ${wa ? "Vizogen — WhatsApp Marketing &amp; Automation" : "Vizogen — AI automation for Google Business Profiles"}<br/>
      info.vizogen@gmail.com · +91 84889 18358
    </p>
  </div>
</div>`;
};

export function buildAdminEmail(booking: Booking, slotLabel: string, product: DemoProduct = "gmb") {
  const wa = product === "whatsapp";
  return wrap(`
    <h2 style="margin:18px 0 8px;font-size:22px">${wa ? "New WhatsApp Marketing demo booked" : "New demo booked"}</h2>
    <p style="margin:0 0 16px;color:#4a4f5c">${wa ? "A new WhatsApp Marketing demo call has been scheduled from the WhatsApp page." : "A new Vizogen demo call has been scheduled."}</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px">
      <tr><td style="padding:8px 0;color:#8a8f9c">Product</td><td style="padding:8px 0"><b>${wa ? "WhatsApp Marketing" : "GMB Automation"}</b></td></tr>
      <tr><td style="padding:8px 0;color:#8a8f9c">Name</td><td style="padding:8px 0"><b>${esc(booking.name)}</b></td></tr>
      <tr><td style="padding:8px 0;color:#8a8f9c">Business</td><td style="padding:8px 0"><b>${esc(booking.businessName)}</b></td></tr>
      <tr><td style="padding:8px 0;color:#8a8f9c">Email</td><td style="padding:8px 0">${esc(booking.email)}</td></tr>
      <tr><td style="padding:8px 0;color:#8a8f9c">Phone</td><td style="padding:8px 0">${esc(booking.phone)}</td></tr>
      <tr><td style="padding:8px 0;color:#8a8f9c">Slot</td><td style="padding:8px 0"><b>${slotLabel}</b></td></tr>
      ${booking.note ? `<tr><td style="padding:8px 0;color:#8a8f9c">Note</td><td style="padding:8px 0">${esc(booking.note)}</td></tr>` : ""}
    </table>`, product);
}

export function buildCustomerEmail(booking: Booking, slotLabel: string, product: DemoProduct = "gmb") {
  const wa = product === "whatsapp";
  return wrap(`
    <h2 style="margin:18px 0 8px;font-size:22px">${wa ? "Your WhatsApp Marketing demo is confirmed 🎉" : "Your Vizogen demo is confirmed 🎉"}</h2>
    <p style="margin:0 0 16px;color:#4a4f5c">Hi ${esc(booking.name)}, thanks for booking a 30-minute ${wa ? "Vizogen WhatsApp Marketing" : "Vizogen"} demo call.</p>
    <div style="border:1px solid ${wa ? "#bbf7d0" : "#e6e8ef"};${wa ? "background:#f0fdf4;" : ""}border-radius:14px;padding:16px;margin-bottom:16px">
      <div style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#8a8f9c">Your slot</div>
      <div style="font-size:18px;font-weight:700;margin-top:6px">${slotLabel}</div>
    </div>
    <p style="margin:0 0 8px;color:#4a4f5c">${wa
      ? `On the call we'll show how ${esc(booking.businessName)} can send WhatsApp broadcasts, set up chatbots and manage every chat from one shared inbox.`
      : `On the call we'll walk through your Google Business Profile, show AI post samples for ${esc(booking.businessName)}, and map out your local ranking plan.`}</p>
    <p style="margin:0;color:#4a4f5c">Need to reschedule? Just reply to this email or WhatsApp us at +91 84889 18358.</p>`, product);
}
