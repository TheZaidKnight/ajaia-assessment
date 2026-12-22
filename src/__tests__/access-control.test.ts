import { describe, expect, it } from "vitest";
import {
  canDeleteDocument,
  canEditDocument,
  canManageShares,
  canReadDocument,
  canRenameDocument,
  isDocumentOwner,
  validateShareGrant,
  type DocumentAccessContext,
} from "@/lib/access-control";
import { verifyPassword } from "@/lib/auth";

const ALICE = "11111111-1111-4111-8111-111111111111";
const BOB = "22222222-2222-4222-8222-222222222222";
const CAROL = "33333333-3333-4333-8333-333333333333";

const docOwnedByAliceSharedWithBob: DocumentAccessContext = {
  ownerId: ALICE,
  sharedWithUserIds: [BOB],
};

describe("access-control", () => {
  it("grants owner full read, edit, rename, delete, and share permissions", () => {
    expect(isDocumentOwner(ALICE, docOwnedByAliceSharedWithBob)).toBe(true);
    expect(canReadDocument(ALICE, docOwnedByAliceSharedWithBob)).toBe(true);
    expect(canEditDocument(ALICE, docOwnedByAliceSharedWithBob)).toBe(true);
    expect(canRenameDocument(ALICE, docOwnedByAliceSharedWithBob)).toBe(true);
    expect(canDeleteDocument(ALICE, docOwnedByAliceSharedWithBob)).toBe(true);
    expect(canManageShares(ALICE, docOwnedByAliceSharedWithBob)).toBe(true);
  });

  it("grants shared user read and edit, but forbids rename, delete, and sharing", () => {
    expect(isDocumentOwner(BOB, docOwnedByAliceSharedWithBob)).toBe(false);
    expect(canReadDocument(BOB, docOwnedByAliceSharedWithBob)).toBe(true);
    expect(canEditDocument(BOB, docOwnedByAliceSharedWithBob)).toBe(true);
    expect(canRenameDocument(BOB, docOwnedByAliceSharedWithBob)).toBe(false);
    expect(canDeleteDocument(BOB, docOwnedByAliceSharedWithBob)).toBe(false);
    expect(canManageShares(BOB, docOwnedByAliceSharedWithBob)).toBe(false);
  });

  it("denies all permissions to an unshared user or unauthenticated actor", () => {
    for (const actor of [CAROL, null, undefined, ""]) {
      expect(canReadDocument(actor, docOwnedByAliceSharedWithBob)).toBe(false);
      expect(canEditDocument(actor, docOwnedByAliceSharedWithBob)).toBe(false);
      expect(canDeleteDocument(actor, docOwnedByAliceSharedWithBob)).toBe(false);
      expect(canManageShares(actor, docOwnedByAliceSharedWithBob)).toBe(false);
    }
  });

  it("validates share grants cleanly (owner check, self-share, duplicates)", () => {
    // Owner sharing with Carol succeeds
    expect(validateShareGrant(ALICE, docOwnedByAliceSharedWithBob, CAROL)).toEqual({
      ok: true,
    });

    // Non-owner attempting to share is rejected with 403
    expect(validateShareGrant(BOB, docOwnedByAliceSharedWithBob, CAROL)).toMatchObject({
      ok: false,
      status: 403,
    });

    // Self-share is rejected with 400
    expect(validateShareGrant(ALICE, docOwnedByAliceSharedWithBob, ALICE)).toMatchObject({
      ok: false,
      status: 400,
    });

    // Duplicate share is rejected with 409
    expect(validateShareGrant(ALICE, docOwnedByAliceSharedWithBob, BOB)).toMatchObject({
      ok: false,
      status: 409,
    });
  });

  it("verifies seeded demo password hash format", () => {
    const aliceSeedHash =
      "scrypt:a11ce000000000000000000000000001:ad63c9c495fc2271a7445e538556e54486cdbf72df1cac9df2fec5d8aab6d3b15a0cb8553b63d64e7dfb06f9f71a3cf6e3b85507e501fb8fcc028c0b0988fba4";
    expect(verifyPassword("password123", aliceSeedHash)).toBe(true);
    expect(verifyPassword("wrong-password", aliceSeedHash)).toBe(false);
  });
});
