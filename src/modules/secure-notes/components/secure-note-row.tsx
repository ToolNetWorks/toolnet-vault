"use client";

import { StickyNote, Pin, Star } from "lucide-react";
import type { SecureNoteItem } from "@/core/vault/schema/types";

export function SecureNoteRow({ item, busy, onOpen, onFavorite, onPin }: { item: SecureNoteItem; busy: boolean; onOpen: () => void; onFavorite: () => void; onPin: () => void }) {
  return <article className="password-row"><button className="password-open" aria-label={`Xem chi tiết ${item.title}`} onClick={onOpen}>
    <StickyNote size={22} aria-hidden="true" /><span className="password-info"><strong>{item.title}</strong>
      <span className="password-subtitle">{[item.category, item.project].filter(Boolean).join(" · ") || "Chưa phân loại"}</span>
      <span className="password-meta">{item.tags.join(", ")}{item.tags.length ? " · " : ""}{new Date(item.updatedAt).toLocaleDateString("vi-VN")}</span>
    </span></button>
    <button className="icon-button" aria-label="Ghim ghi chú" aria-pressed={Boolean(item.pinned)} disabled={busy} onClick={onPin}><Pin size={17} fill={item.pinned ? "currentColor" : "none"} /></button>
    <button className="icon-button" aria-label="Yêu thích ghi chú" aria-pressed={item.favorite} disabled={busy} onClick={onFavorite}><Star size={17} fill={item.favorite ? "currentColor" : "none"} /></button>
  </article>;
}
