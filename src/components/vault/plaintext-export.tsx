"use client";

import { useState } from "react";
import { copyPlaintext, downloadPlaintext } from "@/modules/secure-notes/utils/secure-note-export";
import { useItemLinks } from "./link-context";

export function PlaintextExport({ content, canUse, markdown = false, busy = false }: { content: string; canUse: () => boolean; markdown?: boolean; busy?: boolean }) {
  const [filename, setFilename] = useState("vault-export");
  const [message, setMessage] = useState("");
  const context = useItemLinks();
  const confirmCopy = () => window.confirm("Sao chép nội dung plaintext vào clipboard? Nội dung không được mã hóa và clipboard có thể được ứng dụng khác đọc.");
  const confirmDownload = () => window.confirm("File tải xuống KHÔNG được mã hóa. Chỉ lưu tại nơi an toàn. Tiếp tục?");
  async function copy() {
    const generation = context?.vault.getSessionGeneration();
    const current = () => canUse() && (!context || context.vault.getSessionGeneration() === generation);
    try { if (await copyPlaintext(content, current, confirmCopy) && current()) setMessage("Đã sao chép nội dung."); }
    catch { if (current()) setMessage("Không thể sao chép."); }
  }
  function download(extension: "txt" | "md") {
    try {
      const base = filename.endsWith(`.${extension}`) ? filename.slice(0, -(extension.length + 1)) : filename.replace(/\.[^.]+$/, "");
      if (downloadPlaintext(content, `${base}.${extension}`, extension, canUse, confirmDownload)) setMessage("Đã tải file plaintext.");
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "Không thể tải file."); }
  }
  return <section className="copy-tools"><h3>Xuất plaintext</h3><p className="form-help">Clipboard và file xuất không được mã hóa. Backup toàn Vault phải dùng bản sao mã hóa trong Cài đặt.</p>
    <button type="button" className="secondary-button" disabled={busy} onClick={() => void copy()}>Copy toàn bộ nội dung</button>
    <label htmlFor="plaintext-filename">Tên file (chỉ tên, phần mở rộng tự chọn)</label><input id="plaintext-filename" value={filename} onChange={(e) => setFilename(e.target.value)} />
    <button type="button" className="secondary-button" disabled={busy} onClick={() => download("txt")}>Download .txt</button>
    {markdown && <button type="button" className="secondary-button" disabled={busy} onClick={() => download("md")}>Download .md</button>}
    {message && <p className="form-help" role="status">{message}</p>}
  </section>;
}
