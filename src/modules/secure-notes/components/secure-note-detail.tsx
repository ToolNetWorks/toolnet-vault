"use client";
import { LinkedItemsPanel } from "@/modules/smart-linking/components/linked-items-panel";

import { useState } from "react";
import type { SecureNoteItem } from "@/core/vault/schema/types";
import { PrivateSheet, DetailMetadata, DeleteConfirmation, useCloseOnBackground } from "@/components/vault/private-item-ui";
import { PlaintextExport } from "@/components/vault/plaintext-export";
import { SECRET_MASK } from "@/components/vault/secret-field";
import { MarkdownPreview } from "./markdown-preview";

export function SecureNoteDetail({ item, busy, canUse, onClose, onEdit, onDelete, onDuplicate, onFavorite, onPin, error }: { item: SecureNoteItem; busy: boolean; canUse: () => boolean; onClose: () => void; onEdit: () => void; onDelete: () => void; onDuplicate: () => void; onFavorite: () => void; onPin: () => void; error?: string }) {
  const [visible, setVisible] = useState(false);
  useCloseOnBackground(onClose);
  return <PrivateSheet title={item.title} onClose={onClose} error={error}>
    <div className="detail-actions">
      <button className="secondary-button" disabled={busy} onClick={() => { if (canUse()) onEdit(); }}>Chỉnh sửa</button>
      <button className="secondary-button" disabled={busy} onClick={onDuplicate}>Nhân bản</button>
      <button className="secondary-button" disabled={busy} aria-pressed={item.favorite} onClick={onFavorite}>Yêu thích</button>
      <button className="secondary-button" disabled={busy} aria-pressed={Boolean(item.pinned)} onClick={onPin}>Ghim ghi chú</button>
      <DeleteConfirmation busy={busy} canUse={canUse} onDelete={onDelete} />
    </div>
    <DetailMetadata item={item} />
    <button className="secondary-button" onClick={() => { if (canUse()) setVisible(!visible); }}>{visible ? "Ẩn nội dung ghi chú" : "Hiện nội dung ghi chú"}</button>
    {!visible ? <p>{SECRET_MASK}</p> : item.format === "markdown" ? <MarkdownPreview content={item.content} canUse={canUse} /> : <pre className="note-plaintext">{item.content}</pre>}
    <PlaintextExport content={item.content} canUse={canUse} markdown busy={busy} />
    <LinkedItemsPanel itemId={item.id} />
  </PrivateSheet>;
}
