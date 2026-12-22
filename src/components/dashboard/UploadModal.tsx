"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { FileUp, Loader2, X } from "lucide-react";

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".txt", ".md"];

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (documentId: string) => void;
  onError: (message: string) => void;
}

export function UploadModal({
  isOpen,
  onClose,
  onSuccess,
  onError,
}: UploadModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  if (!isOpen) return null;

  function validateFile(file: File): string | null {
    const lowerName = file.name.trim().toLowerCase();
    const hasAllowedExt = ALLOWED_EXTENSIONS.some(
      (ext) => lowerName.endsWith(ext) && lowerName.length > ext.length
    );

    if (!hasAllowedExt) {
      return "Unsupported file type. Only .txt and .md files are allowed.";
    }
    if (file.size === 0) {
      return "The selected file is empty.";
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return "File exceeds the maximum allowed size of 2 MB.";
    }
    return null;
  }

  function handleSelectFile(file: File | undefined) {
    if (!file) return;
    const validationError = validateFile(file);
    if (validationError) {
      setSelectedFile(null);
      setLocalError(validationError);
      onError(validationError);
      return;
    }
    setLocalError(null);
    setSelectedFile(file);
  }

  function handleInputChange(e: ChangeEvent<HTMLInputElement>) {
    handleSelectFile(e.target.files?.[0]);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    handleSelectFile(e.dataTransfer.files?.[0]);
  }

  async function handleUpload() {
    if (!selectedFile) return;

    const validationError = validateFile(selectedFile);
    if (validationError) {
      setLocalError(validationError);
      onError(validationError);
      return;
    }

    setIsUploading(true);
    setLocalError(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const res = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json().catch(() => ({}))) as {
        document?: { id: string };
        error?: string;
      };

      if (!res.ok || !data.document) {
        const message = data.error ?? "Failed to upload document.";
        setLocalError(message);
        onError(message);
        return;
      }

      setSelectedFile(null);
      onSuccess(data.document.id);
    } catch {
      const message = "Network error while uploading file.";
      setLocalError(message);
      onError(message);
    } finally {
      setIsUploading(false);
    }
  }

  function handleClose() {
    if (isUploading) return;
    setSelectedFile(null);
    setLocalError(null);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-modal-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2
              id="upload-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Upload Document
            </h2>
            <p className="text-xs text-slate-500">
              Supported formats: <strong>.txt</strong>, <strong>.md</strong> (max 2 MB)
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close upload dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition ${
            isDragging
              ? "border-indigo-500 bg-indigo-50/70"
              : "border-slate-300 bg-slate-50 hover:border-indigo-400 hover:bg-slate-100/70"
          }`}
        >
          <FileUp className="mb-2.5 h-8 w-8 text-indigo-600" />
          <p className="text-sm font-medium text-slate-800">
            {selectedFile ? selectedFile.name : "Click to browse or drag & drop"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {selectedFile
              ? `${(selectedFile.size / 1024).toFixed(1)} KB`
              : ".txt or .md files up to 2 MB"}
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,text/plain,text/markdown"
            onChange={handleInputChange}
            className="hidden"
          />
        </div>

        {localError && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {localError}
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={!selectedFile || isUploading}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isUploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Importing…
              </>
            ) : (
              "Upload & Open"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
