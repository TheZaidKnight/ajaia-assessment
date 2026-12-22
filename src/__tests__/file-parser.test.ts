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

  it("parses a .md file into sanitized HTML preserving headings, emphasis, and lists", () => {
    const raw = Buffer.from(
      "# Roadmap\n\n## Q1 Goals\n\n- **Ship** editor\n- _Test_ permissions\n\n<script>alert('xss')</script>",
      "utf8"
    );
    const result = parseUploadedDocument("q1-roadmap.md", raw);

    expect(result.extension).toBe(".md");
    expect(result.title).toBe("q1 roadmap");
    expect(result.contentHtml).toContain("<h1>Roadmap</h1>");
    expect(result.contentHtml).toContain("<h2>Q1 Goals</h2>");
    expect(result.contentHtml).toContain("<strong>Ship</strong>");
    expect(result.contentHtml).toContain("<em>Test</em>");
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

  it("rejects binary payloads disguised with a .txt extension", () => {
    const binary = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0x14]);
    expect(() => parseUploadedDocument("fake.txt", binary)).toThrow(FileValidationError);
  });

  it("derives clean fallback titles from filenames", () => {
    expect(deriveTitleFromFilename("C:\\docs\\project_plan.md")).toBe("project plan");
    expect(deriveTitleFromFilename("   .txt")).toBe("Untitled Document");
  });
});
