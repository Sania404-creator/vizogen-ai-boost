import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const ADMIN_EMAIL = "info.vizogen@gmail.com";

const bookingSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(255),
  phone: z
    .string()
    .trim()
    .min(8)
    .max(20)
    .regex(/^[0-9+\-\s()]+$/),
  businessName: z.string().trim().min(2).max(120),
  slotDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
  slotTime: z.string().trim().min(3).max(20),
  note: z.string().trim().max(600).optional().default(""),
  product: z.enum(["gmb", "whatsapp"]).optional().default("gmb"),
});

export type BookingInput = z.infer<typeof bookingSchema>;

export const createDemoBooking = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => bookingSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendGmail } = await import("@/lib/email.server");
    const { buildAdminEmail, buildCustomerEmail, formatSlot } = await import(
      "@/lib/booking-emails"
    );

    const { data: row, error } = await supabaseAdmin
      .from("demo_bookings")
      .insert({
        name: data.name,
        email: data.email,
        phone: data.phone,
        business_name: data.businessName,
        slot_date: data.slotDate,
        slot_time: data.slotTime,
        note: data.note || null,
        ...(data.product === "whatsapp" ? { source: "whatsapp-crm" } : {}),
      })
      .select("id")
      .single();

    if (error) {
      console.error("Failed to save demo booking", error);
      throw new Error("We couldn't save your booking. Please try again.");
    }

    const pretty = formatSlot(data.slotDate, data.slotTime);

    const adminSent = await sendGmail(
      ADMIN_EMAIL,
      `${data.product === "whatsapp" ? "New WhatsApp Marketing Demo Booked" : "New Demo Booked"} — ${data.businessName} (${pretty})`,
      buildAdminEmail(data, pretty, data.product),
    );
    const customerSent = !data.email ? false : await sendGmail(
      data.email,
      data.product === "whatsapp"
        ? "Your Vizogen WhatsApp Marketing Demo is Confirmed"
        : "Your Vizogen Demo is Confirmed",
      buildCustomerEmail(data, pretty, data.product),
    );

    await supabaseAdmin
      .from("demo_bookings")
      .update({ admin_email_sent: adminSent, customer_email_sent: customerSent })
      .eq("id", row.id);

    return { id: row.id, slotLabel: pretty, emailSent: customerSent };
  });

const leadSchema = z.object({
  name: z.string().trim().min(2).max(100),
  businessName: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .trim()
    .min(8)
    .max(20)
    .regex(/^[0-9+\-\s()]+$/),
  email: z.union([z.string().trim().email().max(255), z.literal("")]).optional(),
  industry: z.string().trim().min(2).max(60),
  preferredTime: z.string().trim().max(60).optional(),
});

export type DemoLeadInput = z.infer<typeof leadSchema>;

export const createDemoLead = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => leadSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendGmail } = await import("@/lib/email.server");
    const { buildLeadAdminEmail, buildLeadCustomerEmail } = await import("@/lib/lead-emails");

    const today = new Date().toISOString().slice(0, 10);

    const { data: row, error } = await supabaseAdmin
      .from("demo_bookings")
      .insert({
        name: data.name,
        email: data.email || "",
        phone: data.phone,
        business_name: data.businessName,
        slot_date: today,
        slot_time: data.preferredTime || "To be confirmed",
        source: "popup",
        note: `Industry: ${data.industry}`,
      })
      .select("id")
      .single();

    if (error) {
      console.error("Failed to save demo lead", error);
      throw new Error("We couldn't save your request. Please try again.");
    }

    const adminSent = await sendGmail(
      ADMIN_EMAIL,
      `New Free Demo Request — ${data.businessName} (${data.industry})`,
      buildLeadAdminEmail({ ...data, email: data.email || "(not provided)" }),
    );
    const customerSent = !data.email ? false : await sendGmail(
      data.email,
      "We've received your Vizogen demo request",
      buildLeadCustomerEmail({ ...data, email: data.email || "" }),
    );

    await supabaseAdmin
      .from("demo_bookings")
      .update({ admin_email_sent: adminSent, customer_email_sent: customerSent })
      .eq("id", row.id);

    return { id: row.id, emailSent: customerSent };
  });
