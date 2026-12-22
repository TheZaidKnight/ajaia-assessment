import type { DocumentAccessContext } from "@/lib/access-control";
import { getSupabaseAdmin } from "@/lib/supabase";
import type {
  DocumentListItem,
  DocumentRecord,
  DocumentShareView,
} from "@/types/database";

export interface DocumentWithAccess {
  document: DocumentRecord;
  owner: {
    id: string;
    name: string;
    email: string;
  };
  access: DocumentAccessContext;
}

export async function getDocumentWithAccess(
  documentId: string
): Promise<DocumentWithAccess | null> {
  const supabase = getSupabaseAdmin();

  const { data: doc, error: docError } = await supabase
    .from("documents")
    .select("id, title, content_json, content_html, owner_id, created_at, updated_at")
    .eq("id", documentId)
    .maybeSingle();

  if (docError) {
    throw new Error(`Failed to fetch document: ${docError.message}`);
  }
  if (!doc) {
    return null;
  }

  const [{ data: owner, error: ownerError }, { data: shares, error: sharesError }] =
    await Promise.all([
      supabase
        .from("users")
        .select("id, name, email")
        .eq("id", doc.owner_id)
        .single(),
      supabase
        .from("document_shares")
        .select("shared_with_user_id")
        .eq("document_id", documentId),
    ]);

  if (ownerError) {
    throw new Error(`Failed to fetch document owner: ${ownerError.message}`);
  }
  if (sharesError) {
    throw new Error(`Failed to fetch document shares: ${sharesError.message}`);
  }

  return {
    document: doc as DocumentRecord,
    owner: owner as { id: string; name: string; email: string },
    access: {
      ownerId: doc.owner_id,
      sharedWithUserIds: (shares ?? []).map((s) => s.shared_with_user_id),
    },
  };
}

export async function listDocumentsForUser(userId: string): Promise<{
  owned: DocumentListItem[];
  shared: DocumentListItem[];
}> {
  const supabase = getSupabaseAdmin();

  const [ownedRes, sharedLinksRes] = await Promise.all([
    supabase
      .from("documents")
      .select("id, title, owner_id, created_at, updated_at")
      .eq("owner_id", userId)
      .order("updated_at", { ascending: false }),
    supabase
      .from("document_shares")
      .select("document_id")
      .eq("shared_with_user_id", userId),
  ]);

  if (ownedRes.error) {
    throw new Error(`Failed to list owned documents: ${ownedRes.error.message}`);
  }
  if (sharedLinksRes.error) {
    throw new Error(`Failed to list shared documents: ${sharedLinksRes.error.message}`);
  }

  const ownedRows = ownedRes.data ?? [];
  const ownedIds = ownedRows.map((d) => d.id);
  const sharedDocIds = (sharedLinksRes.data ?? []).map((s) => s.document_id);

  // Fetch share counts for owned docs and full rows for shared docs in parallel
  const [ownedSharesRes, sharedDocsRes, currentUserRes] = await Promise.all([
    ownedIds.length > 0
      ? supabase
          .from("document_shares")
          .select("document_id")
          .in("document_id", ownedIds)
      : Promise.resolve({ data: [], error: null }),
    sharedDocIds.length > 0
      ? supabase
          .from("documents")
          .select("id, title, owner_id, created_at, updated_at")
          .in("id", sharedDocIds)
          .order("updated_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    supabase.from("users").select("id, name, email").eq("id", userId).single(),
  ]);

  if (ownedSharesRes.error) {
    throw new Error(`Failed to load share counts: ${ownedSharesRes.error.message}`);
  }
  if (sharedDocsRes.error) {
    throw new Error(`Failed to load shared documents: ${sharedDocsRes.error.message}`);
  }
  if (currentUserRes.error) {
    throw new Error(`Failed to load current user: ${currentUserRes.error.message}`);
  }

  const shareCountByDoc = new Map<string, number>();
  for (const row of ownedSharesRes.data ?? []) {
    shareCountByDoc.set(row.document_id, (shareCountByDoc.get(row.document_id) ?? 0) + 1);
  }

  const sharedRows = (sharedDocsRes.data ?? []).filter((d) => d.owner_id !== userId);
  const sharedOwnerIds = Array.from(new Set(sharedRows.map((d) => d.owner_id)));

  const ownerMap = new Map<string, { name: string; email: string }>();
  if (sharedOwnerIds.length > 0) {
    const { data: owners, error: ownersError } = await supabase
      .from("users")
      .select("id, name, email")
      .in("id", sharedOwnerIds);

    if (ownersError) {
      throw new Error(`Failed to load shared document owners: ${ownersError.message}`);
    }
    for (const o of owners ?? []) {
      ownerMap.set(o.id, { name: o.name, email: o.email });
    }
  }

  const owned: DocumentListItem[] = ownedRows.map((doc) => ({
    id: doc.id,
    title: doc.title,
    owner_id: doc.owner_id,
    owner_name: currentUserRes.data.name,
    owner_email: currentUserRes.data.email,
    created_at: doc.created_at,
    updated_at: doc.updated_at,
    is_owner: true,
    share_count: shareCountByDoc.get(doc.id) ?? 0,
  }));

  const shared: DocumentListItem[] = sharedRows.map((doc) => {
    const ownerInfo = ownerMap.get(doc.owner_id) ?? {
      name: "Unknown",
      email: "",
    };
    return {
      id: doc.id,
      title: doc.title,
      owner_id: doc.owner_id,
      owner_name: ownerInfo.name,
      owner_email: ownerInfo.email,
      created_at: doc.created_at,
      updated_at: doc.updated_at,
      is_owner: false,
    };
  });

  return { owned, shared };
}

export async function listSharesForDocument(
  documentId: string
): Promise<DocumentShareView[]> {
  const supabase = getSupabaseAdmin();

  const { data: shares, error } = await supabase
    .from("document_shares")
    .select("id, document_id, shared_with_user_id, created_at")
    .eq("document_id", documentId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Failed to list document shares: ${error.message}`);
  }

  if (!shares || shares.length === 0) {
    return [];
  }

  const userIds = shares.map((s) => s.shared_with_user_id);
  const { data: users, error: usersError } = await supabase
    .from("users")
    .select("id, email, name")
    .in("id", userIds);

  if (usersError) {
    throw new Error(`Failed to load shared users: ${usersError.message}`);
  }

  const userById = new Map((users ?? []).map((u) => [u.id, u]));

  return shares.map((share) => {
    const user = userById.get(share.shared_with_user_id);
    return {
      id: share.id,
      document_id: share.document_id,
      shared_with_user_id: share.shared_with_user_id,
      email: user?.email ?? "",
      name: user?.name ?? "Unknown User",
      created_at: share.created_at,
    };
  });
}
