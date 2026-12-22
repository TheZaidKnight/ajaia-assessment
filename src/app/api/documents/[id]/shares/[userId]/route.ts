import { NextResponse } from "next/server";
import { canManageShares } from "@/lib/access-control";
import { getCurrentUser } from "@/lib/auth";
import { getDocumentWithAccess } from "@/lib/documents-server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { uuidSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string; userId: string }>;
}

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { id, userId } = await context.params;
  if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(userId).success) {
    return NextResponse.json({ error: "Invalid identifier." }, { status: 400 });
  }

  try {
    const record = await getDocumentWithAccess(id);
    if (!record) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    if (!canManageShares(user.id, record.access)) {
      return NextResponse.json(
        { error: "Only the document owner can revoke access." },
        { status: 403 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("document_shares")
      .delete()
      .eq("document_id", id)
      .eq("shared_with_user_id", userId);

    if (error) {
      console.error("Failed to revoke share:", error.message);
      return NextResponse.json(
        { error: "Failed to revoke access." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    console.error("Revoke share error:", err);
    return NextResponse.json(
      { error: "Unexpected error revoking access." },
      { status: 500 }
    );
  }
}
