"use client";

import { Star } from "lucide-react";
import { ProviderIcon } from "@/components/vault/provider-icon";
import type { RecoveryCodesItem } from "@/core/vault/schema/types";
import { recoveryStatus } from "../utils/recovery-status";

export function RecoveryRow({ item, busy, onOpen, onFavorite }: { item: RecoveryCodesItem; busy: boolean; onOpen: () => void; onFavorite: () => void }) {
  const status = recoveryStatus(item.codes);
  return <article className="password-row"><button className="password-open" aria-label={`Xem chi tiết ${item.title}`} onClick={onOpen}>
    <ProviderIcon label={item.provider || item.service} mark={(item.provider || item.service).slice(0, 2).toUpperCase()} />
    <span className="password-info"><strong>{item.title}</strong><span className="password-subtitle">{item.service} · {item.account || item.username || item.email || "Chưa đặt tài khoản"}</span>
      <span className="password-meta">Còn {status.remaining}/{status.total} mã · Đã dùng {status.used} · {status.label} · {new Date(item.updatedAt).toLocaleDateString("vi-VN")}</span>
    </span></button><button className="icon-button" disabled={busy} aria-label="Yêu thích Recovery Codes" aria-pressed={item.favorite} onClick={onFavorite}><Star size={17} fill={item.favorite ? "currentColor" : "none"} /></button>
  </article>;
}
