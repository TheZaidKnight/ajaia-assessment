import { NextResponse } from "next/server";
import {
  canDeleteDocument,
  canEditDocument,
  canReadDocument,
  canRenameDocument,
  isDocumentOwner,
} from "@/lib/access-control";
import { getCurrentUser } from "@/lib/auth";
import { getDocumentWithAccess } from "@/lib/documents-server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { updateDocumentSchema, uuidSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid document ID." }, { status: 400 });
  }

  try {
    const record = await getDocumentWithAccess(id);
    if (!record) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    if (!canReadDocument(user.id, record.access)) {
      return NextResponse.json(
        { error: "You do not have permission to view this document." },
        { status: 403 }
      );
    }

    return NextResponse.json(
      {
        document: record.document,
        owner: record.owner,
        is_owner: isDocumentOwner(user.id, record.access),
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("Get document error:", err);
    return NextResponse.json(
      { error: "Failed to load document." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid document ID." }, { status: 400 });
  }

  try {
    const record = await getDocumentWithAccess(id);
    if (!record) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    if (!canEditDocument(user.id, record.access)) {
      return NextResponse.json(
        { error: "You do not have permission to edit this document." },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = updateDocumentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
        { status: 400 }
      );
    }

    const updateFields: Record<string, unknown> = {};

    if (parsed.data.title !== undefined) {
      const titleChanged = parsed.data.title !== record.document.title;
      if (titleChanged && !canRenameDocument(user.id, record.access)) {
        return NextResponse.json(
          { error: "Only the document owner can rename this document." },
          { status: 403 }
        );
      }
      if (canRenameDocument(user.id, record.access)) {
        updateFields.title = parsed.data.title;
      }
    }

    if (parsed.data.content_json !== undefined) {
      updateFields.content_json = parsed.data.content_json;
    }

    if (parsed.data.content_html !== undefined) {
      updateFields.content_html = parsed.data.content_html;
    }

    if (Object.keys(updateFields).length === 0) {
      return NextResponse.json({ document: record.document }, { status: 200 });
    }

    const supabase = getSupabaseAdmin();
    const { data: updated, error } = await supabase
      .from("documents")
      .update(updateFields)
      .eq("id", id)
      .select("id, title, content_json, content_html, owner_id, created_at, updated_at")
      .single();

    if (error) {
      console.error("Failed to update document:", error.message);
      return NextResponse.json(
        { error: "Failed to save document changes." },
        { status: 500 }
      );
    }

    return NextResponse.json({ document: updated }, { status: 200 });
  } catch (err) {
    console.error("Patch document error:", err);
    return NextResponse.json(
      { error: "Unexpected error saving document." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid document ID." }, { status: 400 });
  }

  try {
    const record = await getDocumentWithAccess(id);
    if (!record) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    if (!canDeleteDocument(user.id, record.access)) {
      return NextResponse.json(
        { error: "Only the document owner can delete this document." },
        { status: 403 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("documents").delete().eq("id", id);

    if (error) {
      console.error("Failed to delete document:", error.message);
      return NextResponse.json(
        { error: "Failed to delete document." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    console.error("Delete document error:", err);
    return NextResponse.json(
      { error: "Unexpected error deleting document." },
      { status: 500 }
    );
  }
}
