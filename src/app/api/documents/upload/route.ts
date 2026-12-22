import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  FileValidationError,
  MAX_UPLOAD_BYTES,
  parseUploadedDocument,
} from "@/lib/file-parser";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a .txt or .md file." },
        { status: 400 }
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "File exceeds the maximum allowed size of 2 MB." },
        { status: 413 }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const parsed = parseUploadedDocument(file.name, bytes);

    const supabase = getSupabaseAdmin();
    const { data: document, error } = await supabase
      .from("documents")
      .insert({
        title: parsed.title,
        // Empty content array signals the Tiptap editor to hydrate from parsed content_html
        content_json: { type: "doc", content: [] },
        content_html: parsed.contentHtml,
        owner_id: user.id,
      })
      .select("id, title, content_json, content_html, owner_id, created_at, updated_at")
      .single();

    if (error) {
      console.error("Failed to save uploaded document:", error.message);
      return NextResponse.json(
        { error: "Failed to save uploaded document." },
        { status: 500 }
      );
    }

    return NextResponse.json({ document }, { status: 201 });
  } catch (err) {
    if (err instanceof FileValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Document upload error:", err);
    return NextResponse.json(
      { error: "Unable to process uploaded file." },
      { status: 500 }
    );
  }
}
