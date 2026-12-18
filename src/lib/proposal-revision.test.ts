import { test } from "node:test";
import assert from "node:assert/strict";
import { isSignedProposal, proposalRevisionPatch } from "./proposal-revision";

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