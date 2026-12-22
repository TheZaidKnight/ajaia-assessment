import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { DocumentEditor } from "@/components/editor/DocumentEditor";
import { canReadDocument, isDocumentOwner } from "@/lib/access-control";
import { getCurrentUser } from "@/lib/auth";
import {
  getDocumentWithAccess,
  listSharesForDocument,
} from "@/lib/documents-server";
import { uuidSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

interface DocPageProps {
  params: Promise<{ id: string }>;
}

function AccessErrorView({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-600">{message}</p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>
    </main>
  );
}

export default async function DocumentPage({ params }: DocPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) {
    return (
      <AccessErrorView
        title="Document not found"
        message="The document link appears to be invalid."
      />
    );
  }

  const record = await getDocumentWithAccess(id);
  if (!record) {
    return (
      <AccessErrorView
        title="Document not found"
        message="This document may have been deleted or does not exist."
      />
    );
  }

  if (!canReadDocument(user.id, record.access)) {
    return (
      <AccessErrorView
        title="Access denied"
        message="You do not have permission to view or edit this document."
      />
    );
  }

  const isOwner = isDocumentOwner(user.id, record.access);
  const initialShares = isOwner ? await listSharesForDocument(id) : [];

  return (
    <DocumentEditor
      currentUser={user}
      initialDocument={record.document}
      owner={record.owner}
      isOwner={isOwner}
      initialShares={initialShares}
    />
  );
}
