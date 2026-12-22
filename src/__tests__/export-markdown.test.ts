import { describe, expect, it } from "vitest";
import {
  htmlToMarkdown,
  toSafeMarkdownFilename,
} from "@/lib/export-markdown";

describe("export-markdown", () => {
  it("converts H1, H2, and paragraphs into clean Markdown", () => {
    const html =
      "<h1>Product Launch Brief</h1><p>Intro paragraph.</p><h2>Milestones</h2><p>Second paragraph.</p>";

    expect(htmlToMarkdown(html)).toBe(
      "# Product Launch Brief\n\nIntro paragraph.\n\n## Milestones\n\nSecond paragraph.\n"
    );
  });

  it("converts bullet and ordered lists produced by Tiptap", () => {
    const html =
      "<ul><li><p>First bullet</p></li><li><p>Second bullet</p></li></ul><ol><li><p>Step one</p></li><li><p>Step two</p></li></ol>";

    expect(htmlToMarkdown(html)).toBe(
      "- First bullet\n- Second bullet\n\n1. Step one\n2. Step two\n"
    );
  });

  it("preserves bold, italic, underline, and decoded entities", () => {
    const html =
      "<p>Use <strong>bold</strong>, <em>italic</em>, <u>underline</u>, and <strong><em>both</em></strong> &amp; more.</p>";

    expect(htmlToMarkdown(html)).toBe(
      "Use **bold**, *italic*, <u>underline</u>, and ***both*** & more.\n"
    );
  });

  it("sanitizes document titles into safe kebab-case filenames with fallback", () => {
    expect(toSafeMarkdownFilename("Q1 Roadmap: Launch & Review!")).toBe(
      "q1-roadmap-launch-review.md"
    );
    expect(toSafeMarkdownFilename("  Café / Résumé Notes  ")).toBe(
      "cafe-resume-notes.md"
    );
    expect(toSafeMarkdownFilename("   !!!   ")).toBe("untitled-document.md");
    expect(toSafeMarkdownFilename("")).toBe("untitled-document.md");
  });
});
