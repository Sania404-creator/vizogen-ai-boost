/**
 * Who is told about client activity on a proposal or bill.
 * Documents created by the main admin are private: only the main admin is told.
 */
export function billingAlertAudience(input: {
  adminIds: string[];
  assignedTo: string | null;
  ownerId: string | null;
  createdBy: string | null;
}): { userIds: string[]; ownerPrivate: boolean; emailAssignee: boolean } {
  const ownerPrivate = Boolean(input.ownerId) && input.createdBy === input.ownerId;
  if (ownerPrivate) {
    return { userIds: [input.ownerId as string], ownerPrivate: true, emailAssignee: false };
  }
  const ids = new Set(input.adminIds);
  if (input.assignedTo) ids.add(input.assignedTo);
  return { userIds: [...ids], ownerPrivate: false, emailAssignee: Boolean(input.assignedTo) };
}
