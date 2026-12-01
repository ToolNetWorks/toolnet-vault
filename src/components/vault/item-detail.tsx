"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, CopyPlus, FolderPlus, Link2, MoreHorizontal, Pencil, Star, Trash2 } from "lucide-react";
import type { VaultItem } from "@/core/vault/schema/types";
import { itemTitle } from "@/core/vault/selectors/selectors";
import { itemService, PROJECT_ITEM_TYPES } from "@/modules/projects/utils/workspace";
import { LinkedItemsPanel } from "@/modules/smart-linking/components/linked-items-panel";
import { PrivateSheet, useCloseOnBackground } from "./private-item-ui";
import { ProviderIcon } from "./provider-icon";
import { providerMark } from "@/modules/api-keys/utils/providers";
import { useItemLinks } from "./link-context";
import { CopyButton } from "./copy-button";
import { copyCredential } from "./copy-credential";

export interface ItemDetailActions {
  busy: boolean; canUse: () => boolean; onClose: () => void; onEdit: () => void;
  onFavorite: () => void; onDuplicate: () => void; onDelete: () => void;
}

export function DetailSection({ title, children, collapsed = false }: { title: string; children: ReactNode; collapsed?: boolean }) {
  if (collapsed) return <details className="credential-detail-section"><summary>{title}<ChevronDown size={17} /></summary><div>{children}</div></details>;
  return <section className="credential-detail-section"><h3>{title}</h3><div>{children}</div></section>;
}

export function ItemDetail({ item, children, metadata, extraActions, quickActions, status, error, ...actions }: ItemDetailActions & {
  item: VaultItem; children: ReactNode; metadata?: ReactNode; extraActions?: ReactNode; quickActions?: ReactNode; status?: ReactNode; error?: string;
}) {
  const context = useItemLinks();
  const [menu, setMenu] = useState(false);
  useCloseOnBackground(actions.onClose);
  const invoke = (action: () => void) => { if (!actions.busy && actions.canUse()) action(); };
  const menuAction = (action: () => void) => invoke(() => { setMenu(false); action(); });
  const link = (mode: "links" | "projects") => invoke(() => { setMenu(false); window.dispatchEvent(new CustomEvent("vault:item-action", { detail: { itemId: item.id, mode } })); });
  const provider = itemService(item);
  const label = PROJECT_ITEM_TYPES.find((entry) => entry.type === item.type)?.label;
  return <PrivateSheet title={itemTitle(item)} className="credential-detail-sheet" onClose={actions.onClose} error={error} navigation={<header className="credential-detail-navigation">
    <button type="button" className="credential-back" aria-label="Quay lại" onClick={actions.onClose}><ChevronLeft size={21} /><span>Quay lại</span></button>
    <div><button type="button" className="icon-button" aria-label={item.favorite ? "Bỏ yêu thích" : "Yêu thích"} aria-pressed={item.favorite} disabled={actions.busy} onClick={() => invoke(actions.onFavorite)}><Star size={20} fill={item.favorite ? "currentColor" : "none"} /></button><button type="button" className="icon-button item-action-menu" aria-label="Thao tác mục" onClick={() => invoke(() => setMenu(true))}><MoreHorizontal size={22} /></button></div>
  </header>}>
    <div className="credential-detail-scroll">
      <div className="credential-detail-identity"><ProviderIcon label={provider} mark={providerMark(provider)} /><h2>{itemTitle(item)}</h2><p>{label}{provider && provider !== itemTitle(item) ? ` · ${provider}` : ""}</p>{status && <div className="credential-status">{status}</div>}</div>
      <div className="credential-detail-toolbar"><button type="button" className="secondary-button" disabled={actions.busy} onClick={() => invoke(actions.onEdit)}><Pencil size={16} />Chỉnh sửa</button>{quickActions}</div>
      <section className="item-credentials" aria-label="Thông tin xác thực">{children}</section>
      <LinkedItemsPanel itemId={item.id} />
      <details className="item-advanced credential-detail-section"><summary>Thông tin nâng cao<ChevronDown size={17} /></summary><div>
        {item.category && <p>Danh mục: {item.category}</p>}{item.project && <p>Project: {item.project}</p>}{Boolean(item.tags?.length) && <p>Tags: {item.tags?.join(", ")}</p>}
        {metadata}
        <dl className="private-metadata"><dt>Ngày tạo</dt><dd>{new Date(item.createdAt).toLocaleString("vi-VN")}</dd><dt>Cập nhật</dt><dd>{new Date(item.updatedAt).toLocaleString("vi-VN")}</dd></dl>
      </div></details>
    </div>
    {menu && <PrivateSheet title="Thao tác mục" className="credential-action-sheet" onClose={() => setMenu(false)} navigation={<header className="credential-picker-header"><h2>Thao tác mục</h2><button type="button" onClick={() => setMenu(false)}>Xong</button></header>}>
      <div className="credential-action-identity"><strong>{itemTitle(item)}</strong><small>{label}</small></div>
      <div className="item-action-options">
        <button type="button" disabled={actions.busy} onClick={() => invoke(actions.onEdit)}><Pencil size={18} />Chỉnh sửa</button>
        <button type="button" disabled={actions.busy} aria-pressed={item.favorite} onClick={() => menuAction(actions.onFavorite)}><Star size={18} />{item.favorite ? "Bỏ yêu thích" : "Yêu thích"}</button>
        {context?.vault.data?.version === 3 && <><button type="button" disabled={actions.busy} onClick={() => link("links")}><Link2 size={18} />Liên kết dữ liệu</button><button type="button" disabled={actions.busy} onClick={() => link("projects")}><FolderPlus size={18} />Project & nhóm dịch vụ</button></>}
        <button type="button" disabled={actions.busy} onClick={() => menuAction(actions.onDuplicate)}><CopyPlus size={18} />Nhân bản</button>
        {extraActions}
        <p className="credential-delete-notice">Xóa vĩnh viễn sẽ gỡ mục khỏi mọi Project, nhóm dịch vụ và dữ liệu liên kết.</p>
        <button type="button" className="item-delete-action danger-button" disabled={actions.busy} onClick={() => invoke(() => {
          if (!window.confirm("Xóa vĩnh viễn mục gốc khỏi Vault, tất cả Projects, nhóm dịch vụ và các liên kết? Không thể hoàn tác.") || !actions.canUse()) return;
          actions.onDelete();
        })}><Trash2 size={18} />Xóa vĩnh viễn</button>
      </div>
    </PrivateSheet>}
  </PrivateSheet>;
}

export function DetailField({ label, value, canUse, children }: { label: string; value: string; canUse: () => boolean; children?: ReactNode }) {
  const context = useItemLinks();
  if (!value) return null;
  return <div className="detail-field"><span>{label}</span><div>{children ?? <code className="detail-pre">{value}</code>}<CopyButton label={label} compact onCopy={() => copyCredential(value, canUse, context?.vault.getSessionGeneration)} /></div></div>;
}
