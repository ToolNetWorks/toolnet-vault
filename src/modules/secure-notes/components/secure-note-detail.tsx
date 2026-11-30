"use client";

import type { SecureNoteItem } from "@/core/vault/schema/types";
import { useCloseOnBackground } from "@/components/vault/private-item-ui";
import { ItemDetail } from "@/components/vault/item-detail";
import { PlaintextExport } from "@/components/vault/plaintext-export";
import { MarkdownPreview } from "./markdown-preview";
import { SecretField } from "@/components/vault/secret-field";

export function SecureNoteDetail({ item, busy, canUse, onClose, onEdit, onDelete, onDuplicate, onFavorite, onPin, error }: { item: SecureNoteItem; busy: boolean; canUse: () => boolean; onClose: () => void; onEdit: () => void; onDelete: () => void; onDuplicate: () => void; onFavorite: () => void; onPin: () => void; error?: string }) {
  useCloseOnBackground(onClose);
  return <ItemDetail item={item} busy={busy} canUse={canUse} onClose={onClose} onEdit={onEdit} onDelete={onDelete} onDuplicate={onDuplicate} onFavorite={onFavorite} error={error} extraActions={<button type="button" disabled={busy} aria-pressed={Boolean(item.pinned)} onClick={() => { if (canUse()) onPin(); }}>Ghim ghi chú</button>} metadata={<PlaintextExport content={item.content} canUse={canUse} markdown busy={busy} />}>
    <SecretField label="nội dung ghi chú" value={item.content} canUse={canUse} multiline
      confirmCopy={() => window.confirm("Sao chép nội dung plaintext vào clipboard? Nội dung không được mã hóa và clipboard có thể được ứng dụng khác đọc.")}
      renderValue={(content) => item.format === "markdown" ? <MarkdownPreview content={content} canUse={canUse} /> : <pre className="note-plaintext">{content}</pre>} />
  </ItemDetail>;
}
