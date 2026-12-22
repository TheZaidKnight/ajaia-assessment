import { NextResponse } from "next/server";
import { canManageShares, validateShareGrant } from "@/lib/access-control";
import { getCurrentUser } from "@/lib/auth";
import {
  getDocumentWithAccess,
  listSharesForDocument,
} from "@/lib/documents-server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { shareDocumentSchema, uuidSchema } from "@/lib/validation";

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

    if (!canManageShares(user.id, record.access)) {
      return NextResponse.json(
        { error: "Only the document owner can view or manage shares." },
        { status: 403 }
      );
    }

    const shares = await listSharesForDocument(id);
    return NextResponse.json({ shares }, { status: 200 });
  } catch (err) {
    console.error("List shares error:", err);
    return NextResponse.json(
      { error: "Failed to load shared users." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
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

    if (!canManageShares(user.id, record.access)) {
      return NextResponse.json(
        { error: "Only the document owner can share this document." },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = shareDocumentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid email address." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: targetUser, error: userError } = await supabase
      .from("users")
      .select("id, email, name")
      .eq("email", parsed.data.email)
      .maybeSingle();

    if (userError) {
      console.error("Lookup share target failed:", userError.message);
      return NextResponse.json(
        { error: "Failed to look up user." },
        { status: 500 }
      );
    }

    if (!targetUser) {
      return NextResponse.json(
        { error: "No user found with that email address." },
        { status: 404 }
      );
    }

    const check = validateShareGrant(user.id, record.access, targetUser.id);
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: check.status });
    }

    const { data: inserted, error: insertError } = await supabase
      .from("document_shares")
      .insert({
        document_id: id,
        shared_with_user_id: targetUser.id,
      })
      .select("id, document_id, shared_with_user_id, created_at")
      .single();

    if (insertError) {
      console.error("Failed to create share:", insertError.message);
      return NextResponse.json(
        { error: "Failed to share document." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        share: {
          ...inserted,
          email: targetUser.email,
          name: targetUser.name,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Grant share error:", err);
    return NextResponse.json(
      { error: "Unexpected error sharing document." },
      { status: 500 }
    );
  }
}
