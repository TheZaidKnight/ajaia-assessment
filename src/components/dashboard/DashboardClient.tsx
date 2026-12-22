"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Clock,
  FilePlus2,
  FileText,
  FileUp,
  Loader2,
  LogOut,
  Pencil,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { UploadModal } from "@/components/dashboard/UploadModal";
import type { DocumentListItem, SessionUser } from "@/types/database";

interface DashboardClientProps {
  user: SessionUser;
  initialOwned: DocumentListItem[];
  initialShared: DocumentListItem[];
}

interface ToastState {
  type: "error" | "success";
  message: string;
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function DashboardClient({
  user,
  initialOwned,
  initialShared,
}: DashboardClientProps) {
  const router = useRouter();
  const [ownedDocs, setOwnedDocs] = useState<DocumentListItem[]>(initialOwned);
  const [sharedDocs] = useState<DocumentListItem[]>(initialShared);

  const [isCreating, setIsCreating] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  // Inline rename state for owned docs
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [isSavingRename, setIsSavingRename] = useState(false);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<DocumentListItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Toast feedback
  const [toast, setToast] = useState<ToastState | null>(null);

  function showToast(type: ToastState["type"], message: string) {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 5000);
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setIsSigningOut(false);
    }
  }

  async function handleCreateDocument() {
    setIsCreating(true);
    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Untitled Document" }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        document?: { id: string };
        error?: string;
      };

      if (!res.ok || !data.document) {
        showToast("error", data.error ?? "Failed to create document.");
        return;
      }

      router.push(`/docs/${data.document.id}`);
    } catch {
      showToast("error", "Network error while creating document.");
    } finally {
      setIsCreating(false);
    }
  }

  function startRename(doc: DocumentListItem) {
    setRenamingId(doc.id);
    setRenameValue(doc.title);
  }

  function cancelRename() {
    setRenamingId(null);
    setRenameValue("");
  }

  async function submitRename(e: FormEvent, docId: string) {
    e.preventDefault();
    const trimmed = renameValue.trim();
    if (!trimmed) {
      showToast("error", "Document title cannot be empty.");
      return;
    }

    setIsSavingRename(true);
    try {
      const res = await fetch(`/api/documents/${docId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmed }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        document?: { title: string; updated_at: string };
        error?: string;
      };

      if (!res.ok || !data.document) {
        showToast("error", data.error ?? "Failed to rename document.");
        return;
      }

      setOwnedDocs((prev) =>
        prev.map((d) =>
          d.id === docId
            ? {
                ...d,
                title: data.document!.title,
                updated_at: data.document!.updated_at,
              }
            : d
        )
      );
      setRenamingId(null);
      setRenameValue("");
      showToast("success", "Document renamed.");
    } catch {
      showToast("error", "Network error while renaming document.");
    } finally {
      setIsSavingRename(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);

    try {
      const res = await fetch(`/api/documents/${deleteTarget.id}`, {
        method: "DELETE",
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        showToast("error", data.error ?? "Failed to delete document.");
        return;
      }

      setOwnedDocs((prev) => prev.filter((d) => d.id !== deleteTarget.id));
      setDeleteTarget(null);
      showToast("success", "Document deleted.");
    } catch {
      showToast("error", "Network error while deleting document.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <FileText className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              Ajaia Docs
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <div className="text-sm font-medium text-slate-900">{user.name}</div>
              <div className="text-xs text-slate-500">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {/* Action Bar */}
        <div className="mb-8 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Your Workspace</h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Create a new document or import{" "}
              <span className="font-medium text-slate-700">.txt</span> /{" "}
              <span className="font-medium text-slate-700">.md</span> files (max 2 MB).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsUploadOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <FileUp className="h-4 w-4 text-indigo-600" />
              Upload (.txt / .md)
            </button>

            <button
              type="button"
              onClick={handleCreateDocument}
              disabled={isCreating}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {isCreating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FilePlus2 className="h-4 w-4" />
              )}
              New Document
            </button>
          </div>
        </div>

        {/* Owned by me */}
        <section className="mb-10" aria-labelledby="owned-docs-heading">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2
                id="owned-docs-heading"
                className="text-base font-semibold text-slate-900"
              >
                Owned by me
              </h2>
              <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                {ownedDocs.length}
              </span>
            </div>
          </div>

          {ownedDocs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-sm text-slate-600">
                You don&apos;t own any documents yet. Click{" "}
                <strong>New Document</strong> or{" "}
                <strong>Upload (.txt / .md)</strong> to get started.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
              {ownedDocs.map((doc) => {
                const isRenaming = renamingId === doc.id;
                return (
                  <div
                    key={doc.id}
                    className="flex flex-col justify-between gap-3 px-5 py-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      {isRenaming ? (
                        <form
                          onSubmit={(e) => submitRename(e, doc.id)}
                          className="flex items-center gap-2"
                        >
                          <input
                            type="text"
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            maxLength={200}
                            autoFocus
                            className="w-full max-w-sm rounded-lg border border-indigo-400 px-2.5 py-1.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                          />
                          <button
                            type="submit"
                            disabled={isSavingRename}
                            className="inline-flex items-center rounded-lg bg-indigo-600 p-1.5 text-white hover:bg-indigo-700 disabled:opacity-50"
                            aria-label="Save new title"
                          >
                            {isSavingRename ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Check className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={cancelRename}
                            className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                            aria-label="Cancel rename"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/docs/${doc.id}`}
                            className="truncate text-sm font-semibold text-slate-900 hover:text-indigo-600"
                          >
                            {doc.title}
                          </Link>
                          <span className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
                            Owner
                          </span>
                          {(doc.share_count ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                              <Users className="h-3 w-3" />
                              Shared with {doc.share_count}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                        <Clock className="h-3.5 w-3.5" />
                        <span>Updated {formatTimestamp(doc.updated_at)}</span>
                      </div>
                    </div>

                    {!isRenaming && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Link
                          href={`/docs/${doc.id}`}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Open
                        </Link>
                        <button
                          type="button"
                          onClick={() => startRename(doc)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          title="Rename document"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(doc)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                          title="Delete document"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Shared with me */}
        <section aria-labelledby="shared-docs-heading">
          <div className="mb-3 flex items-center gap-2">
            <h2
              id="shared-docs-heading"
              className="text-base font-semibold text-slate-900"
            >
              Shared with me
            </h2>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              {sharedDocs.length}
            </span>
          </div>

          {sharedDocs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-sm text-slate-600">
                No documents have been shared with you yet.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
              {sharedDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-col justify-between gap-3 px-5 py-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/docs/${doc.id}`}
                        className="truncate text-sm font-semibold text-slate-900 hover:text-indigo-600"
                      >
                        {doc.title}
                      </Link>
                      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                        Shared
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span>
                        Owner: <strong className="font-medium text-slate-700">{doc.owner_name}</strong> ({doc.owner_email})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        Updated {formatTimestamp(doc.updated_at)}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center">
                    <Link
                      href={`/docs/${doc.id}`}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Open & Edit
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Upload Modal */}
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onSuccess={(docId) => {
          setIsUploadOpen(false);
          router.push(`/docs/${docId}`);
        }}
        onError={(message) => showToast("error", message)}
      />

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h2
              id="delete-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Delete document?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to permanently delete{" "}
              <strong className="text-slate-900">{deleteTarget.title}</strong>?
              All shared access will also be removed.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={isDeleting}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {isDeleting && <Loader2 className="h-4 w-4 animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed right-5 bottom-5 z-50 flex max-w-sm items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
            toast.type === "error"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="rounded p-0.5 hover:bg-black/5"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
