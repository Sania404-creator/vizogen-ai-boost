import { test } from "node:test";
import assert from "node:assert/strict";
import { billingAlertAudience } from "./billing-privacy";

const base = { adminIds: ["owner", "admin2"], assignedTo: "rep1", ownerId: "owner" };

test("alerts about a main admin document reach only the main admin", () => {
  const a = billingAlertAudience({ ...base, createdBy: "owner" });
  assert.deepEqual(a.userIds, ["owner"]);
  assert.equal(a.ownerPrivate, true);
  assert.equal(a.emailAssignee, false);
});

test("alerts about a staff document reach all admins and the assigned rep", () => {
  const a = billingAlertAudience({ ...base, createdBy: "rep1" });
  assert.deepEqual(a.userIds.sort(), ["admin2", "owner", "rep1"]);
  assert.equal(a.ownerPrivate, false);
  assert.equal(a.emailAssignee, true);
});

test("a document with no known creator is not treated as private", () => {
  const a = billingAlertAudience({ ...base, ownerId: null, createdBy: null });
  assert.equal(a.ownerPrivate, false);
});
