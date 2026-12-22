"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Trash2, UserPlus, Users, X } from "lucide-react";
import type { DocumentShareView } from "@/types/database";

const DEMO_EMAILS = [
  "alice@ajaia.demo",
  "bob@ajaia.demo",
  "carol@ajaia.demo",
] as const;

interface ShareModalProps {
  isOpen: boolean;
  documentId: string;
  documentTitle: string;
  ownerEmail: string;
  shares: DocumentShareView[];
  onSharesChange: (shares: DocumentShareView[]) => void;
  onClose: () => void;
}

export function ShareModal({
  isOpen,
  documentId,
  documentTitle,
  ownerEmail,
  shares,
  onSharesChange,
  onClose,
}: ShareModalProps) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isGranting, setIsGranting] = useState(false);
  const [revokingUserId, setRevokingUserId] = useState<string | null>(null);

  if (!isOpen) return null;

  const sharedEmails = new Set(shares.map((s) => s.email.toLowerCase()));
  const suggestedDemoEmails = DEMO_EMAILS.filter(
    (demoEmail) =>
      demoEmail !== ownerEmail.toLowerCase() && !sharedEmails.has(demoEmail)
  );

  async function handleGrant(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setError("Please enter a user email address.");
      return;
    }

    setIsGranting(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        share?: DocumentShareView;
        error?: string;
      };

      if (!res.ok || !data.share) {
        setError(data.error ?? "Failed to share document.");
        return;
      }

      onSharesChange([...shares, data.share]);
      setEmail("");
      setSuccess(`Shared with ${data.share.email}.`);
    } catch {
      setError("Network error while sharing document.");
    } finally {
      setIsGranting(false);
    }
  }

  async function handleRevoke(targetUserId: string, targetEmail: string) {
    setError(null);
    setSuccess(null);
    setRevokingUserId(targetUserId);

    try {
      const res = await fetch(
        `/api/documents/${documentId}/shares/${targetUserId}`,
        { method: "DELETE" }
      );

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to revoke access.");
        return;
      }

      onSharesChange(
        shares.filter((s) => s.shared_with_user_id !== targetUserId)
      );
      setSuccess(`Revoked access for ${targetEmail}.`);
    } catch {
      setError("Network error while revoking access.");
    } finally {
      setRevokingUserId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-modal-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2
              id="share-modal-title"
              className="flex items-center gap-2 text-lg font-semibold text-slate-900"
            >
              <Users className="h-5 w-5 text-indigo-600" />
              Share Document
            </h2>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {documentTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close share dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleGrant} className="space-y-3">
          <div>
            <label
              htmlFor="share-email"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Invite collaborator by email (read & edit content)
            </label>
            <div className="flex gap-2">
              <input
                id="share-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="bob@ajaia.demo"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <button
                type="submit"
                disabled={isGranting}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {isGranting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                Share
              </button>
            </div>
          </div>

          {suggestedDemoEmails.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <span>Quick fill:</span>
              {suggestedDemoEmails.map((demoEmail) => (
                <button
                  key={demoEmail}
                  type="button"
                  onClick={() => {
                    setEmail(demoEmail);
                    setError(null);
                  }}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  {demoEmail}
                </button>
              ))}
            </div>
          )}
        </form>

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700"
          >
            {success}
          </div>
        )}

        <div className="mt-5 border-t border-slate-200 pt-4">
          <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Shared with ({shares.length})
          </h3>

          {shares.length === 0 ? (
            <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
              Only you can access this document right now.
            </p>
          ) : (
            <ul className="space-y-2">
              {shares.map((share) => {
                const isRevoking = revokingUserId === share.shared_with_user_id;
                return (
                  <li
                    key={share.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900">
                        {share.name}
                      </div>
                      <div className="truncate text-xs text-slate-500">
                        {share.email}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleRevoke(share.shared_with_user_id, share.email)
                      }
                      disabled={isRevoking}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      {isRevoking ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      Revoke
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
