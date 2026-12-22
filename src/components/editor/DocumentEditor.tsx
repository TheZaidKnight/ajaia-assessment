"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Loader2,
  Save,
  Share2,
} from "lucide-react";
import { EditorToolbar } from "@/components/editor/EditorToolbar";
import { ShareModal } from "@/components/sharing/ShareModal";
import {
  htmlToMarkdown,
  toSafeMarkdownFilename,
} from "@/lib/export-markdown";
import type {
  DocumentRecord,
  DocumentShareView,
  SessionUser,
} from "@/types/database";

type SaveStatus = "saved" | "unsaved" | "saving" | "error";

interface DocumentEditorProps {
  currentUser: SessionUser;
  initialDocument: DocumentRecord;
  owner: {
    id: string;
    name: string;
    email: string;
  };
  isOwner: boolean;
  initialShares: DocumentShareView[];
}

const AUTOSAVE_DELAY_MS = 1200;

export function DocumentEditor({
  currentUser,
  initialDocument,
  owner,
  isOwner,
  initialShares,
}: DocumentEditorProps) {
  const [title, setTitle] = useState(initialDocument.title);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string>(
    initialDocument.updated_at
  );
  const [shares, setShares] = useState<DocumentShareView[]>(initialShares);
  const [isShareOpen, setIsShareOpen] = useState(false);

  const titleRef = useRef(title);
  titleRef.current = title;

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDirtyRef = useRef(false);

  const hasJsonContent =
    Array.isArray(initialDocument.content_json?.content) &&
    initialDocument.content_json.content.length > 0;

  const initialContent = hasJsonContent
    ? initialDocument.content_json
    : initialDocument.content_html || "<p></p>";

  const saveDocument = useCallback(
    async (editorInstance: ReturnType<typeof useEditor>) => {
      if (!editorInstance) return;

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }

      const trimmedTitle = titleRef.current.trim();
      if (isOwner && !trimmedTitle) {
        setSaveStatus("error");
        setSaveError("Document title cannot be empty.");
        return;
      }

      setSaveStatus("saving");
      setSaveError(null);

      const payload: Record<string, unknown> = {
        content_json: editorInstance.getJSON(),
        content_html: editorInstance.getHTML(),
      };

      // Only owners may rename documents (enforced server-side as well)
      if (isOwner) {
        payload.title = trimmedTitle;
      }

      try {
        const res = await fetch(`/api/documents/${initialDocument.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = (await res.json().catch(() => ({}))) as {
          document?: { updated_at: string; title: string };
          error?: string;
        };

        if (!res.ok) {
          setSaveStatus("error");
          setSaveError(data.error ?? "Failed to save changes.");
          return;
        }

        isDirtyRef.current = false;
        setSaveStatus("saved");
        if (data.document?.updated_at) {
          setLastSavedAt(data.document.updated_at);
        }
      } catch {
        setSaveStatus("error");
        setSaveError("Network error while saving. Please retry.");
      }
    },
    [initialDocument.id, isOwner]
  );

  const scheduleAutosave = useCallback(
    (editorInstance: ReturnType<typeof useEditor>) => {
      isDirtyRef.current = true;
      setSaveStatus("unsaved");
      setSaveError(null);

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = setTimeout(() => {
        void saveDocument(editorInstance);
      }, AUTOSAVE_DELAY_MS);
    },
    [saveDocument]
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2] },
      }),
      Underline,
    ],
    content: initialContent,
    immediatelyRender: false,
    onUpdate({ editor: updatedEditor }) {
      scheduleAutosave(updatedEditor);
    },
  });

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  // Warn before closing tab with unsaved changes
  useEffect(() => {
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      if (isDirtyRef.current) {
        e.preventDefault();
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  // Keyboard shortcut Ctrl+S / Cmd+S for manual save
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveDocument(editor);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editor, saveDocument]);

  function handleTitleChange(newTitle: string) {
    if (!isOwner) return;
    setTitle(newTitle);
    titleRef.current = newTitle;
    scheduleAutosave(editor);
  }

  function handleExportMarkdown() {
    if (!editor) return;
    const markdown = htmlToMarkdown(editor.getHTML());
    const filename = toSafeMarkdownFilename(titleRef.current);
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Dashboard
            </Link>

            <div className="min-w-0 flex-1">
              {isOwner ? (
                <input
                  type="text"
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  maxLength={200}
                  aria-label="Document title"
                  placeholder="Untitled Document"
                  className="w-full truncate rounded-md border border-transparent px-2 py-1 text-base font-semibold text-slate-900 hover:border-slate-200 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              ) : (
                <div className="flex items-center gap-2 px-1">
                  <h1 className="truncate text-base font-semibold text-slate-900">
                    {title}
                  </h1>
                  <span
                    title="Only the document owner can rename this document"
                    className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                  >
                    Shared by {owner.name}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {/* Save Status Indicator */}
            <div className="flex items-center gap-1.5 text-xs font-medium">
              {saveStatus === "saving" && (
                <span className="inline-flex items-center gap-1 text-indigo-600">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Saving…
                </span>
              )}
              {saveStatus === "saved" && (
                <span
                  className="inline-flex items-center gap-1 text-emerald-600"
                  title={`Last saved ${new Date(lastSavedAt).toLocaleString()}`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Saved
                </span>
              )}
              {saveStatus === "unsaved" && (
                <span className="text-amber-600">Unsaved changes</span>
              )}
              {saveStatus === "error" && (
                <span className="inline-flex items-center gap-1 text-red-600">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Save failed
                </span>
              )}
            </div>

            {/* Manual Save Button */}
            <button
              type="button"
              onClick={() => void saveDocument(editor)}
              disabled={saveStatus === "saving"}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              Save
            </button>

            {/* Export Markdown Button (Owner & Shared Editors) */}
            <button
              type="button"
              onClick={handleExportMarkdown}
              disabled={!editor}
              title="Download document as Markdown (.md)"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5 text-slate-600" />
              Export .md
            </button>

            {/* Share Button (Owner Only) */}
            {isOwner && (
              <button
                type="button"
                onClick={() => setIsShareOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <Share2 className="h-3.5 w-3.5 text-indigo-600" />
                Share
                {shares.length > 0 && (
                  <span className="rounded-full bg-indigo-100 px-1.5 py-0.2 text-[11px] font-semibold text-indigo-700">
                    {shares.length}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Error Banner */}
      {saveError && (
        <div
          role="alert"
          className="mx-auto mt-4 flex max-w-4xl items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{saveError}</span>
          </div>
          <button
            type="button"
            onClick={() => void saveDocument(editor)}
            className="rounded-md bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* Editor Surface */}
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-2 py-0.5 font-medium ring-1 ring-inset ${
                isOwner
                  ? "bg-indigo-50 text-indigo-700 ring-indigo-600/20"
                  : "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
              }`}
            >
              {isOwner ? "Owner" : "Shared Editor"}
            </span>
            <span>
              Signed in as <strong className="font-medium text-slate-700">{currentUser.email}</strong>
            </span>
          </div>
          <span>Auto-saves after typing · Ctrl/Cmd + S to save now</span>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <EditorToolbar editor={editor} />
          <div className="tiptap-editor px-6 py-5 sm:px-8 sm:py-6">
            <EditorContent editor={editor} />
          </div>
        </div>
      </main>

      {/* Owner-Only Share Modal */}
      {isOwner && (
        <ShareModal
          isOpen={isShareOpen}
          documentId={initialDocument.id}
          documentTitle={title}
          ownerEmail={owner.email}
          shares={shares}
          onSharesChange={setShares}
          onClose={() => setIsShareOpen(false)}
        />
      )}
    </div>
  );
}
