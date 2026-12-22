import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listDocumentsForUser } from "@/lib/documents-server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createDocumentSchema } from "@/lib/validation";

const DEFAULT_CONTENT_JSON = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const result = await listDocumentsForUser(user.id);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    console.error("Failed to list documents:", err);
    return NextResponse.json(
      { error: "Failed to load documents." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const rawBody = await request.text();
    const body = rawBody ? JSON.parse(rawBody) : {};
    const parsed = createDocumentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid document payload." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: document, error } = await supabase
      .from("documents")
      .insert({
        title: parsed.data.title ?? "Untitled Document",
        content_json: parsed.data.content_json ?? DEFAULT_CONTENT_JSON,
        content_html: parsed.data.content_html ?? "<p></p>",
        owner_id: user.id,
      })
      .select("id, title, content_json, content_html, owner_id, created_at, updated_at")
      .single();

    if (error) {
      console.error("Failed to create document:", error.message);
      return NextResponse.json(
        { error: "Failed to create document." },
        { status: 500 }
      );
    }

    return NextResponse.json({ document }, { status: 201 });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }
    console.error("Create document error:", err);
    return NextResponse.json(
      { error: "Unexpected error creating document." },
      { status: 500 }
    );
  }
}
