export interface DocumentAccessContext {
  ownerId: string;
  sharedWithUserIds: readonly string[];
}

export type ShareGrantCheckResult =
  | { ok: true }
  | { ok: false; status: 400 | 403 | 409; error: string };

export function isDocumentOwner(
  userId: string | null | undefined,
  doc: Pick<DocumentAccessContext, "ownerId">
): boolean {
  return Boolean(userId) && userId === doc.ownerId;
}

export function isSharedWithUser(
  userId: string | null | undefined,
  doc: DocumentAccessContext
): boolean {
  if (!userId) return false;
  return doc.sharedWithUserIds.includes(userId);
}

export function canReadDocument(
  userId: string | null | undefined,
  doc: DocumentAccessContext
): boolean {
  return isDocumentOwner(userId, doc) || isSharedWithUser(userId, doc);
}

export function canEditDocument(
  userId: string | null | undefined,
  doc: DocumentAccessContext
): boolean {
  return isDocumentOwner(userId, doc) || isSharedWithUser(userId, doc);
}

export function canRenameDocument(
  userId: string | null | undefined,
  doc: Pick<DocumentAccessContext, "ownerId">
): boolean {
  return isDocumentOwner(userId, doc);
}

export function canDeleteDocument(
  userId: string | null | undefined,
  doc: Pick<DocumentAccessContext, "ownerId">
): boolean {
  return isDocumentOwner(userId, doc);
}

export function canManageShares(
  userId: string | null | undefined,
  doc: Pick<DocumentAccessContext, "ownerId">
): boolean {
  return isDocumentOwner(userId, doc);
}

export function validateShareGrant(
  actorUserId: string | null | undefined,
  doc: DocumentAccessContext,
  targetUserId: string
): ShareGrantCheckResult {
  if (!canManageShares(actorUserId, doc)) {
    return {
      ok: false,
      status: 403,
      error: "Only the document owner can share this document.",
    };
  }

  if (targetUserId === doc.ownerId) {
    return {
      ok: false,
      status: 400,
      error: "You cannot share a document with its owner.",
    };
  }

  if (doc.sharedWithUserIds.includes(targetUserId)) {
    return {
      ok: false,
      status: 409,
      error: "Document is already shared with this user.",
    };
  }

  return { ok: true };
}
