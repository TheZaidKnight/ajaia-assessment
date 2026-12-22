function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

function convertInline(html: string): string {
  let text = html.replace(/<br\s*\/?>/gi, "\n");

  // Preserve underline as clean HTML <u>...</u> since Markdown has no native underline
  text = text
    .replace(/<u(?:\s[^>]*)?>/gi, "%%U_OPEN%%")
    .replace(/<\/u>/gi, "%%U_CLOSE%%");

  // Convert bold, italic, and inline code (loop handles nested formatting cleanly)
  let previous: string;
  do {
    previous = text;
    text = text
      .replace(/<(?:strong|b)(?:\s[^>]*)?>([\s\S]*?)<\/(?:strong|b)>/gi, "**$1**")
      .replace(/<(?:em|i)(?:\s[^>]*)?>([\s\S]*?)<\/(?:em|i)>/gi, "*$1*")
      .replace(/<code(?:\s[^>]*)?>([\s\S]*?)<\/code>/gi, "`$1`");
  } while (text !== previous);

  // Strip any remaining HTML tags (such as Tiptap's <p> wrappers inside <li>)
  text = text.replace(/<[^>]+>/g, "");

  // Restore underline tags and decode HTML entities
  text = decodeHtmlEntities(text)
    .replace(/%%U_OPEN%%/g, "<u>")
    .replace(/%%U_CLOSE%%/g, "</u>");

  return text.trim();
}

function convertListItems(listHtml: string, ordered: boolean): string {
  const items: string[] = [];
  const itemRegex = /<li(?:\s[^>]*)?>([\s\S]*?)<\/li>/gi;
  let match: RegExpExecArray | null;
  let index = 1;

  while ((match = itemRegex.exec(listHtml)) !== null) {
    const content = convertInline(match[1]).replace(/\n+/g, " ");
    if (content) {
      const prefix = ordered ? `${index}. ` : "- ";
      items.push(`${prefix}${content}`);
      index += 1;
    }
  }

  return items.join("\n");
}

/**
 * Converts Tiptap HTML (headings H1/H2, bold, italic, underline, paragraphs,
 * bullet lists, and ordered lists) into clean Markdown.
 */
export function htmlToMarkdown(html: string): string {
  const trimmed = html.trim();
  if (!trimmed) {
    return "";
  }

  const blocks: string[] = [];
  const blockRegex =
    /<(h1|h2|h3|p|ul|ol|blockquote)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi;

  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(trimmed)) !== null) {
    const tag = match[1].toLowerCase();
    const inner = match[2];

    if (tag === "h1") {
      const content = convertInline(inner);
      if (content) blocks.push(`# ${content}`);
    } else if (tag === "h2") {
      const content = convertInline(inner);
      if (content) blocks.push(`## ${content}`);
    } else if (tag === "h3") {
      const content = convertInline(inner);
      if (content) blocks.push(`### ${content}`);
    } else if (tag === "ul") {
      const list = convertListItems(inner, false);
      if (list) blocks.push(list);
    } else if (tag === "ol") {
      const list = convertListItems(inner, true);
      if (list) blocks.push(list);
    } else if (tag === "blockquote") {
      const content = convertInline(inner);
      if (content) {
        blocks.push(
          content
            .split("\n")
            .map((line) => `> ${line}`)
            .join("\n")
        );
      }
    } else if (tag === "p") {
      const content = convertInline(inner);
      if (content) blocks.push(content);
    }
  }

  if (blocks.length === 0) {
    const fallback = convertInline(trimmed);
    return fallback ? `${fallback}\n` : "";
  }

  return `${blocks.join("\n\n")}\n`;
}

/**
 * Generates a safe kebab-case `.md` filename from a document title,
 * falling back to `untitled-document.md`.
 */
export function toSafeMarkdownFilename(title: string): string {
  const slug = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");

  return `${slug || "untitled-document"}.md`;
}
