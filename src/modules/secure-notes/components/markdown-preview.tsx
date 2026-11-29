"use client";

import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CopyButton } from "@/components/vault/copy-button";
import { MARKDOWN_ELEMENTS, safeMarkdownUrl } from "../utils/markdown-policy";

export function MarkdownPreview({ content, canUse }: { content: string; canUse: () => boolean }) {
  return <div className="markdown-preview"><Markdown
    remarkPlugins={[remarkGfm]}
    skipHtml
    allowedElements={MARKDOWN_ELEMENTS}
    urlTransform={(url) => safeMarkdownUrl(url) ?? ""}
    components={{
      a: ({ href, children }) => {
        const safe = href ? safeMarkdownUrl(href) : undefined;
        if (!safe) return <span>{children}</span>;
        return <a href={safe} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer" onClick={(event) => {
          if (!canUse()) event.preventDefault();
        }}>{children}</a>;
      },
      input: ({ checked }) => <input type="checkbox" checked={Boolean(checked)} disabled readOnly />,
      pre: ({ node, children }) => {
        const codeNode = node?.children.find((child) => child.type === "element" && child.tagName === "code");
        const text = codeNode?.type === "element" ? codeNode.children.map((child) => child.type === "text" ? child.value : "").join("") : "";
        const language = codeNode?.type === "element" && Array.isArray(codeNode.properties.className)
          ? String(codeNode.properties.className[0] ?? "").replace(/^language-/, "") : "plaintext";
        return <div className="note-code-block"><div className="note-code-heading"><small>{language || "plaintext"}</small>
          <CopyButton label="code block" onCopy={async () => {
            if (!canUse()) return false;
            try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
          }} />
        </div><pre>{children}</pre></div>;
      },
    }}
  >{content}</Markdown></div>;
}
