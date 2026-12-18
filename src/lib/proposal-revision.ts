/** Signed documents stay immutable; revise them as a separate document. */
export function isSignedProposal(status: string): boolean {
  return status === "confirmed" || status === "accepted";
}

/** An unsigned revision invalidates the old acceptance link until it is resent. */
export function proposalRevisionPatch(status: string, version: number, token: string) {
  if (isSignedProposal(status)) throw new Error("Signed documents require a new version.");
  return {
    status: "draft",
    version: status === "draft" ? version : version + 1,
    share_token: token,
    sent_at: null,
    viewed_at: null,
    expires_at: null,
    token_used_at: null,
    decided_at: null,
  };
}