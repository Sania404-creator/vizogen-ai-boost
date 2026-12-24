import { afterAll, expect, mock, test } from "bun:test";

// Exercise the actual save handler without sessions, live writes or client emails.
mock.module("@tanstack/react-start", () => ({
  createServerFn: () => {
    const chain = {
      middleware: () => chain,
      inputValidator: () => chain,
      handler: (handler) => handler,
    };
    return chain;
  },
}));
mock.module("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));

const { saveProposal } = await import("./proposals.functions");
afterAll(() => mock.restore());

async function saveDocument(kind, original, editor) {
  let row = original ? { ...original } : {};
  let write = {};
  let operation = "";
  const query = {
    select: () => query,
    eq: () => query,
    maybeSingle: async () => ({ data: original, error: null }),
    update: (payload) => {
      operation = "update";
      write = payload;
      return query;
    },
    insert: (payload) => {
      operation = "insert";
      write = payload;
      return query;
    },
    single: async () => {
      row = { ...(operation === "update" ? row : {}), ...write };
      return { data: row, error: null };
    },
    then: (resolve) => Promise.resolve(resolve({ count: original ? 1 : 0 })),
  };
  const handler = saveProposal;
  await handler({
    data: {
      ...(original ? { id: "document-id" } : {}),
      leadId: "lead-id", title: "Updated services", clientName: "Client",
      clientCompany: "Clinic", clientEmail: "", scope: "Revised scope",
      deliverables: [], pricing: [{ item: "Marketing", qty: 1, price: 5000 }],
      currency: "INR", notes: "", terms: "", kind, issuerName: "Vizogen",
      billingTermsType: "general",
    },
    context: { userId: editor, supabase: { from: () => query } },
  });
  return { row, write, operation };
}

for (const kind of ["proposal", "billing"]) {
  test(`main admin edits preserve the staff creator of an unsigned ${kind}`, async () => {
    const { row, write, operation } = await saveDocument(kind, {
      status: "sent", version: 2, lead_id: "lead-id", created_by: "sales-rep",
    }, "main-admin");
    expect(operation).toBe("update");
    expect(write).not.toHaveProperty("created_by");
    expect(row["created_by"]).toBe("sales-rep");
    expect(row["pricing"]).toEqual([{ item: "Marketing", qty: 1, price: 5000 }]);
    expect(row["status"]).toBe("draft");
    expect(row["version"]).toBe(3);
  });
}

test("main admin's own documents stay private after edits", async () => {
  const { row } = await saveDocument("proposal", {
    status: "draft", version: 1, lead_id: "lead-id", created_by: "main-admin",
  }, "main-admin");
  expect(row["created_by"]).toBe("main-admin");
});

test("new documents belong to their creator", async () => {
  for (const editor of ["sales-rep", "main-admin"]) {
    const { row, operation } = await saveDocument("billing", null, editor);
    expect(operation).toBe("insert");
    expect(row["created_by"]).toBe(editor);
  }
});

test("a separate revision of a signed document belongs to its new creator", async () => {
  const { row, operation } = await saveDocument("proposal", {
    status: "confirmed", version: 1, lead_id: "lead-id", created_by: "sales-rep",
  }, "main-admin");
  expect(operation).toBe("insert");
  expect(row["created_by"]).toBe("main-admin");
});