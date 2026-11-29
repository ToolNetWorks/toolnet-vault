// Absolute HTTP(S) only: no relative navigation, credentials, automatic fetching,
// mail handlers or protocol-relative URLs. React escapes all text nodes.
export function safeMarkdownUrl(value: string): string | undefined {
  if (!/^https?:\/\//i.test(value) || /[\u0000-\u0020\u007f]/.test(value)) return undefined;
  try {
    const url = new URL(value);
    if (url.username || url.password) return undefined;
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export const MARKDOWN_ELEMENTS = [
  "p", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6", "strong", "em",
  "del", "blockquote", "ul", "ol", "li", "input", "code", "pre", "table",
  "thead", "tbody", "tr", "th", "td", "a",
];
