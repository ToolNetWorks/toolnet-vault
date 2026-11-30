"use client";

import type { ReactNode } from "react";
import type { VaultItem } from "@/core/vault/schema/types";
import { itemTitle } from "@/core/vault/selectors/selectors";
import { itemService, PROJECT_ITEM_TYPES } from "@/modules/projects/utils/workspace";
import { LinkedItemsPanel } from "@/modules/smart-linking/components/linked-items-panel";
import { MoreHorizontal } from "lucide-react";
import { PrivateSheet, useCloseOnBackground } from "./private-item-ui";
import { ProviderIcon } from "./provider-icon";
import { useItemLinks } from "./link-context";
import { CopyButton } from "./copy-button";

export interface ItemDetailActions {
  busy: boolean; canUse: () => boolean; onClose: () => void; onEdit: () => void;
  onFavorite: () => void; onDuplicate: () => void; onDelete: () => void;
}

export function ItemDetail({ item, children, metadata, extraActions, error, ...actions }: ItemDetailActions & {
  item: VaultItem; children: ReactNode; metadata?: ReactNode; extraActions?: ReactNode; error?: string;
}) {
  const context = useItemLinks();
  useCloseOnBackground(actions.onClose);
  const invoke = (action: () => void) => { if (!actions.busy && actions.canUse()) action(); };
  const link = (mode: "links" | "projects") => invoke(() => window.dispatchEvent(new CustomEvent("vault:item-action", { detail: { itemId: item.id, mode } })));
  const provider = itemService(item);
  return <PrivateSheet title={itemTitle(item)} onClose={actions.onClose} error={error} header={<>
    <div className="detail-title"><ProviderIcon label={provider} mark={provider.slice(0, 2).toUpperCase()} /><div><h2>{itemTitle(item)}</h2><small>{PROJECT_ITEM_TYPES.find((entry) => entry.type === item.type)?.label}</small></div></div>
    <details className="item-action-menu"><summary aria-label="Thao tác mục"><MoreHorizontal size={20} /></summary><div className="item-action-options">
      <button type="button" disabled={actions.busy} onClick={() => invoke(actions.onEdit)}>Chỉnh sửa</button>
      <button type="button" disabled={actions.busy} aria-pressed={item.favorite} onClick={() => invoke(actions.onFavorite)}>{item.favorite ? "Bỏ yêu thích" : "Yêu thích"}</button>
      <button type="button" disabled={actions.busy || context?.vault.data?.version !== 3} onClick={() => link("links")}>Liên kết dữ liệu</button>
      <button type="button" disabled={actions.busy || context?.vault.data?.version !== 3} onClick={() => link("projects")}>Thêm vào Project</button>
      <button type="button" disabled={actions.busy || context?.vault.data?.version !== 3} onClick={() => link("projects")}>Di chuyển</button>
      <button type="button" disabled={actions.busy} onClick={() => invoke(actions.onDuplicate)}>Nhân bản</button>
      {extraActions}
      <button type="button" className="item-delete-action danger-button" disabled={actions.busy} onClick={() => invoke(() => {
        if (["secure_note", "recovery_codes", "custom", "totp"].includes(item.type) && (!window.confirm("Xóa vĩnh viễn mục khỏi Vault và tất cả Project? Không thể hoàn tác.") || !actions.canUse())) return;
        actions.onDelete();
      })}>Xóa vĩnh viễn</button>
    </div></details>
  </>}>
    <section className="item-credentials" aria-label="Thông tin xác thực">{children}</section>
    <LinkedItemsPanel itemId={item.id} />
    <details className="item-advanced"><summary>Thông tin nâng cao</summary>
      {item.category && <p>Danh mục: {item.category}</p>}{item.project && <p>Project: {item.project}</p>}{Boolean(item.tags?.length) && <p>Tags: {item.tags?.join(", ")}</p>}
      {metadata}
      <dl className="private-metadata"><dt>Ngày tạo</dt><dd>{new Date(item.createdAt).toLocaleString("vi-VN")}</dd><dt>Cập nhật</dt><dd>{new Date(item.updatedAt).toLocaleString("vi-VN")}</dd></dl>
    </details>
  </PrivateSheet>;
}

export function DetailField({ label, value, canUse, children }: { label: string; value: string; canUse: () => boolean; children?: ReactNode }) {
  if (!value) return null;
  return <div className="detail-field"><span>{label}</span><div>{children ?? <code className="detail-pre">{value}</code>}<CopyButton label={label} compact onCopy={async () => {
    if (!canUse()) return false;
    try { await navigator.clipboard.writeText(value); return canUse(); } catch { return false; }
  }} /></div></div>;
}
