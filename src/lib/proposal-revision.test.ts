import { test } from "node:test";
import assert from "node:assert/strict";
import { canDeleteProposal, isSignedProposal, proposalRevisionPatch } from "./proposal-revision";

test("sent proposals can be revised with a fresh acceptance link", () => {
  const patch = proposalRevisionPatch("sent", 2, "revised-link");
  assert.equal(patch.status, "draft");
  assert.equal(patch.version, 3);
  assert.equal(patch.share_token, "revised-link");
  assert.equal(patch.sent_at, null);
  assert.equal(patch.viewed_at, null);
  assert.equal(patch.token_used_at, null);
});

test("client-requested changes can be revised and resent", () => {
  assert.equal(proposalRevisionPatch("changes_requested", 1, "new-link").version, 2);
  assert.equal(proposalRevisionPatch("viewed", 1, "new-link").status, "draft");
});

test("saving a draft again after a failed send does not create another revision", () => {
  assert.equal(proposalRevisionPatch("draft", 3, "retry-link").version, 3);
});

test("signed proposals cannot be overwritten", () => {
  for (const status of ["accepted", "confirmed"]) {
    assert.equal(isSignedProposal(status), true);
    assert.throws(() => proposalRevisionPatch(status, 1, "new-link"), /new version/);
  }
  assert.equal(isSignedProposal("sent"), false);
});

test("unsigned proposals can be deleted within 30 days of creation", () => {
  const now = new Date("2026-12-21T12:00:00Z");
  assert.equal(canDeleteProposal("sent", "2026-11-22T12:00:00Z", now), true);
  assert.equal(canDeleteProposal("draft", "2026-11-20T12:00:00Z", now), false);
});

test("signed proposals can never be deleted", () => {
  const now = new Date("2026-12-21T12:00:00Z");
  assert.equal(canDeleteProposal("confirmed", "2026-12-20T12:00:00Z", now), false);
  assert.equal(canDeleteProposal("accepted", "2026-12-20T12:00:00Z", now), false);
});
