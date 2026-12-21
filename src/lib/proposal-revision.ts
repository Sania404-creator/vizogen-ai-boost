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

export const PROPOSAL_DELETE_DAYS = 30;

/** Only unsigned documents created within the last 30 days may be deleted. */
export function canDeleteProposal(status: string, createdAt: string, now: Date = new Date()): boolean {
  if (isSignedProposal(status)) return false;
  const age = now.getTime() - new Date(createdAt).getTime();
  return Number.isFinite(age) && age <= PROPOSAL_DELETE_DAYS * 24 * 60 * 60 * 1000;
}
