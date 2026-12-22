import { describe, expect, it } from "vitest";
import {
  FileValidationError,
  MAX_UPLOAD_BYTES,
  deriveTitleFromFilename,
  parseUploadedDocument,
} from "@/lib/file-parser";

describe("file-parser", () => {
  it("parses a .txt file into escaped HTML paragraphs", () => {
    const raw = Buffer.from(
      "Hello <script>alert(1)</script>\nSecond line\n\nSecond paragraph & more",
      "utf8"
    );
    const result = parseUploadedDocument("meeting_notes-2026.txt", raw);

    expect(result.extension).toBe(".txt");
    expect(result.title).toBe("meeting notes 2026");
    expect(result.contentHtml).toBe(
      "<p>Hello &lt;script&gt;alert(1)&lt;/script&gt;<br>Second line</p><p>Second paragraph &amp; more</p>"
    );
  });

  it("handles Windows CRLF line endings cleanly in .txt files", () => {
    const raw = Buffer.from("Line one\r\nLine two\r\n\r\nParagraph two", "utf8");
    const result = parseUploadedDocument("windows-notes.txt", raw);

    expect(result.contentHtml).toBe(
      "<p>Line one<br>Line two</p><p>Paragraph two</p>"
    );
  });

  it("accepts uppercase .TXT and .MD extensions case-insensitively", () => {
    const txtResult = parseUploadedDocument("NOTES.TXT", Buffer.from("Hello", "utf8"));
    const mdResult = parseUploadedDocument("SPEC.MD", Buffer.from("# Title", "utf8"));

    expect(txtResult.extension).toBe(".txt");
    expect(mdResult.extension).toBe(".md");
    expect(mdResult.contentHtml).toContain("<h1>Title</h1>");
  });

  it("parses a .md file into sanitized HTML preserving headings, emphasis, and lists", () => {
    const raw = Buffer.from(
      "# Roadmap\n\n## Q1 Goals\n\n- **Ship** editor\n- _Test_ permissions\n\n1. First step\n2. Second step\n\n<script>alert('xss')</script>",
      "utf8"
    );
    const result = parseUploadedDocument("q1-roadmap.md", raw);

    expect(result.extension).toBe(".md");
    expect(result.title).toBe("q1 roadmap");
    expect(result.contentHtml).toContain("<h1>Roadmap</h1>");
    expect(result.contentHtml).toContain("<h2>Q1 Goals</h2>");
    expect(result.contentHtml).toContain("<strong>Ship</strong>");
    expect(result.contentHtml).toContain("<em>Test</em>");
    expect(result.contentHtml).toContain("<ol>");
    expect(result.contentHtml).toContain("<li>First step</li>");
    expect(result.contentHtml).not.toContain("<script");
  });

  it("rejects disallowed file extensions such as .docx and .pdf", () => {
    const buf = Buffer.from("hello", "utf8");
    expect(() => parseUploadedDocument("report.docx", buf)).toThrow(FileValidationError);
    expect(() => parseUploadedDocument("report.pdf", buf)).toThrow(FileValidationError);
    expect(() => parseUploadedDocument(".txt", buf)).toThrow(FileValidationError);
  });

  it("rejects empty files and files exceeding 2 MB", () => {
    expect(() => parseUploadedDocument("empty.txt", new Uint8Array(0))).toThrow(
      FileValidationError
    );

    const oversized = new Uint8Array(MAX_UPLOAD_BYTES + 1).fill(0x61);
    try {
      parseUploadedDocument("huge.txt", oversized);
      expect.unreachable("Should have thrown FileValidationError");
    } catch (err) {
      expect(err).toBeInstanceOf(FileValidationError);
      expect((err as FileValidationError).status).toBe(413);
    }
  });

  it("accepts a valid .txt file at exactly the 2 MB limit", () => {
    const exactLimit = new Uint8Array(MAX_UPLOAD_BYTES).fill(0x61);
    const result = parseUploadedDocument("exact-limit.txt", exactLimit);

    expect(result.extension).toBe(".txt");
    expect(result.title).toBe("exact limit");
  });

  it("rejects binary payloads disguised with a .txt extension", () => {
    const binary = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0x14]);
    expect(() => parseUploadedDocument("fake.txt", binary)).toThrow(FileValidationError);
  });

  it("derives clean fallback titles from Windows and POSIX filenames", () => {
    expect(deriveTitleFromFilename("C:\\docs\\project_plan.md")).toBe("project plan");
    expect(deriveTitleFromFilename("/home/user/notes/sprint-review.txt")).toBe(
      "sprint review"
    );
    expect(deriveTitleFromFilename("   .txt")).toBe("Untitled Document");
  });
});