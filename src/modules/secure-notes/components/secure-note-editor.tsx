"use client";

import { useState } from "react";
import { MarkdownPreview } from "./markdown-preview";

export function SecureNoteEditor({ value, format, canUse, onChange }: { value: string; format: "plaintext" | "markdown"; canUse: () => boolean; onChange: (value: string) => void }) {
  const [preview, setPreview] = useState(false);
  return <section>
    {format === "markdown" && <div className="detail-actions">
      <button type="button" className="secondary-button" aria-pressed={!preview} onClick={() => setPreview(false)}>Edit</button>
      <button type="button" className="secondary-button" aria-pressed={preview} onClick={() => { if (canUse()) setPreview(true); }}>Preview</button>
    </div>}
    {preview && format === "markdown" ? <MarkdownPreview content={value} canUse={canUse} /> : <>
      <label htmlFor="note-content">Nội dung</label>
      <textarea className="note-editor" id="note-content" rows={12} value={value} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => { if (canUse()) onChange(e.target.value); }} />
    </>}
    <p className="form-help">{new TextEncoder().encode(value).length} / 65536 bytes UTF-8. Nội dung được giữ nguyên, không tự lưu khi gõ.</p>
  </section>;
}
