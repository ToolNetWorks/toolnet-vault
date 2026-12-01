"use client";
import { useContext, useState } from "react";
import { Copy, Eye, FolderPlus, Link2, LogOut, Pencil, Star, Trash2, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { AuthenticatorAccount } from "../types";
import { CurrentProjectContext, useItemLinks } from "@/components/vault/link-context";
import { PrivateSheet } from "@/components/vault/private-item-ui";
import { AuthenticatorLinks } from "./authenticator-links";

export function AccountActions({ account, busy, canUse, onClose, onDetail, onEdit, onDelete, onFavorite, onCopy, projectId: explicitProject }: {
  account: AuthenticatorAccount; busy: boolean; canUse: () => boolean; projectId?: string;
  onClose: () => void; onDetail: () => void; onEdit: () => void; onDelete: () => void; onFavorite: () => void; onCopy: () => void;
}) {
  const context = useItemLinks();
  const currentProject = useContext(CurrentProjectContext);
  const projectId = explicitProject ?? currentProject;
  const [linkMode, setLinkMode] = useState<"projects" | "account" | "data" | null>(null);
  const [error, setError] = useState("");
  const v3 = context?.vault.data?.version === 3;
  const writable = !busy && (!context || (v3 ? context.vault.v3WriteEnabled : context.vault.schemaVersion < 3 || context.vault.v2WriteEnabled));
  const relationshipWritable = writable && (!context || context.vault.smartLinkingWriteEnabled);
  const invoke = (action: () => void) => { if (canUse()) { onClose(); action(); } };
  const row = (label: string, Icon: LucideIcon, action: () => void, disabled = false) => <button type="button" className="auth-action" disabled={disabled} onClick={action}><Icon size={20} /><span>{label}</span></button>;
  if (linkMode) return <PrivateSheet className="auth-sheet auth-picker-sheet" title={linkMode === "projects" ? "Thêm vào dự án" : "Liên kết dữ liệu"} onClose={onClose}><AuthenticatorLinks itemId={account.id} initialMode={linkMode} /></PrivateSheet>;
  return <PrivateSheet className="auth-sheet auth-action-sheet" title={account.issuer} onClose={onClose}>
    <p className="auth-action-account">{account.account}</p>
    <div className="auth-action-group">
      {row("Xem chi tiết", Eye, () => invoke(onDetail))}
      {row("Sao chép OTP", Copy, () => invoke(onCopy))}
    </div>
    <div className="auth-action-group">
      {row("Chỉnh sửa", Pencil, () => invoke(onEdit), !writable)}
      {row(account.favorite ? "Bỏ yêu thích" : "Yêu thích", Star, () => invoke(onFavorite), !writable)}
      {v3 && <>{row("Thêm vào dự án", FolderPlus, () => setLinkMode("projects"), !writable)}{row("Liên kết tài khoản", UserRound, () => setLinkMode("account"), !relationshipWritable)}{row("Liên kết dữ liệu", Link2, () => setLinkMode("data"), !relationshipWritable)}</>}
      {v3 && projectId && row("Gỡ khỏi dự án này", LogOut, () => {
        if (!canUse() || !window.confirm("Gỡ tài khoản khỏi dự án này? Tài khoản gốc vẫn được giữ trong Vault.") || !canUse()) return;
        void context!.vault.removeItemFromProject(projectId, account.id).then((saved) => { if (saved) onClose(); else if (canUse()) setError("Không thể lưu. Hãy mở khóa lại Vault."); }).catch(() => { if (canUse()) setError("Không thể gỡ tài khoản khỏi dự án."); });
      }, !writable)}
    </div>
    <div className="auth-action-group auth-danger-group">{row("Xóa tài khoản", Trash2, () => invoke(onDelete), !writable)}</div>
    {error && <p role="alert" className="form-error">{error}</p>}
  </PrivateSheet>;
}
