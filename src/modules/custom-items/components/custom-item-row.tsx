"use client";

import { Box, Star } from "lucide-react";
import type { CustomItem } from "@/core/vault/schema/types";
import { displayFieldLabel } from "../utils/custom-item";

export function CustomItemRow({ item, busy, onOpen, onFavorite }: { item: CustomItem; busy: boolean; onOpen: () => void; onFavorite: () => void }) {
  return <article className="password-row"><button type="button" className="password-open" aria-label={`Xem chi tiết ${item.title}`} onClick={onOpen}><Box size={22} aria-hidden="true" /><span className="password-info"><strong>{item.title}</strong><span className="password-subtitle">{[item.category, item.project].filter(Boolean).join(" · ") || "Mục tùy chỉnh"}</span><span className="password-meta">{item.fields.map(displayFieldLabel).join(", ") || "Chưa có trường"}</span></span></button><button type="button" className="icon-button" aria-label="Yêu thích mục tùy chỉnh" aria-pressed={item.favorite} disabled={busy} onClick={onFavorite}><Star size={17} fill={item.favorite ? "currentColor" : "none"} /></button></article>;
}
