import { marked } from "marked";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_EXTENSIONS = [".txt", ".md"] as const;
export type AllowedExtension = (typeof ALLOWED_EXTENSIONS)[number];

export interface ParsedUploadResult {
  title: string;
  extension: AllowedExtension;
  contentHtml: string;
}

export class FileValidationError extends Error {
  public readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "FileValidationError";
    this.status = status;
  }
}

export function getAllowedExtension(filename: string): AllowedExtension | null {
  const trimmed = filename.trim().toLowerCase();
  for (const ext of ALLOWED_EXTENSIONS) {
    if (trimmed.endsWith(ext) && trimmed.length > ext.length) {
      return ext;
    }
  }
  return null;
}

export function deriveTitleFromFilename(filename: string): string {
  const base = filename
    .trim()
    .replace(/^.*[\\/]/, "")
    .replace(/\.(txt|md)$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!base) {
    return "Untitled Document";
  }

  return base.slice(0, 120);
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Strips potentially unsafe HTML elements and attributes from rendered Markdown.
 */
export function sanitizeHtml(html: string): string {
  let clean = html
    // Remove script, style, iframe, object, embed blocks completely
    .replace(/<(script|style|iframe|object|embed|form)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|style|iframe|object|embed|form|input|button)[^>]*\/?>/gi, "")
    // Strip inline event handlers like onclick="..."
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    // Neutralize javascript: or data: href/src values
    .replace(/(href|src)\s*=\s*(["'])\s*(?:javascript|data):[^"']*\2/gi, '$1=""');

  // Keep only tags supported by our Tiptap toolbar + basic inline formatting
  const allowedTags = new Set([
    "p",
    "br",
    "h1",
    "h2",
    "h3",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "ul",
    "ol",
    "li",
    "blockquote",
    "code",
    "pre",
    "hr",
  ]);

  clean = clean.replace(/<\/?([a-zA-Z0-9-]+)(?:\s[^>]*)?>/g, (match, tagName: string) => {
    const lower = tagName.toLowerCase();
    if (!allowedTags.has(lower)) {
      return "";
    }
    if (match.startsWith("</")) {
      return `</${lower}>`;
    }
    if (lower === "br" || lower === "hr") {
      return `<${lower}>`;
    }
    return `<${lower}>`;
  });

  return clean.trim() || "<p></p>";
}

export function plainTextToHtml(text: string): string {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (!normalized) {
    return "<p></p>";
  }

  const paragraphs = normalized.split(/\n{2,}/);
  return paragraphs
    .map((para) => {
      const escaped = escapeHtml(para.trim()).replace(/\n/g, "<br>");
      return `<p>${escaped}</p>`;
    })
    .join("");
}

export function markdownToSafeHtml(markdown: string): string {
  const normalized = markdown.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (!normalized) {
    return "<p></p>";
  }

  const rendered = marked.parse(normalized, {
    async: false,
    gfm: true,
    breaks: false,
  }) as string;

  return sanitizeHtml(rendered);
}

export function parseUploadedDocument(
  filename: string,
  buffer: Uint8Array
): ParsedUploadResult {
  const extension = getAllowedExtension(filename);
  if (!extension) {
    throw new FileValidationError(
      "Unsupported file type. Only .txt and .md files are allowed.",
      400
    );
  }

  if (buffer.byteLength === 0) {
    throw new FileValidationError("Uploaded file is empty.", 400);
  }

  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new FileValidationError(
      "File exceeds the maximum allowed size of 2 MB.",
      413
    );
  }

  // Reject binary payloads containing NUL bytes
  for (let i = 0; i < buffer.byteLength; i++) {
    if (buffer[i] === 0) {
      throw new FileValidationError(
        "File appears to be binary rather than plain UTF-8 text.",
        400
      );
    }
  }

  let decodedText: string;
  try {
    decodedText = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    throw new FileValidationError("File must be valid UTF-8 text.", 400);
  }

  const contentHtml =
    extension === ".md"
      ? markdownToSafeHtml(decodedText)
      : plainTextToHtml(decodedText);

  return {
    title: deriveTitleFromFilename(filename),
    extension,
    contentHtml,
  };
}
