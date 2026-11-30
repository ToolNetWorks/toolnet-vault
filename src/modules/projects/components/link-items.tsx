"use client";

import { useMemo, useState } from "react";
import type { useVault } from "@/core/vault/use-vault";
import type { VaultDataV3, VaultItemType } from "@/core/vault/schema/types";
import { PrivateSheet, useCloseOnBackground } from "@/components/vault/private-item-ui";
import { buildSearchIndex, searchIndex } from "@/modules/global-search/utils/search-engine";
import { PROJECT_ITEM_TYPES } from "../utils/workspace";
import { ProviderIcon } from "@/components/vault/provider-icon";
import { linkProviderMap } from "@/modules/smart-linking/utils/linking";

export function LinkItems({ data, vault, projectId, groupId, onClose }: { data: VaultDataV3; vault: ReturnType<typeof useVault>; projectId: string; groupId?: string; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<VaultItemType | "all">("all");
  const [changes, setChanges] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const index = useMemo(() => buildSearchIndex(data), [data]);
  const providers = useMemo(() => linkProviderMap(data), [data]);
  const linked = new Set(groupId ? data.serviceMemberships?.filter((link) => link.groupId === groupId).map((link) => link.itemId) : data.memberships.filter((link) => link.projectId === projectId).map((link) => link.itemId));
  const results = searchIndex(index, query, { type });
  useCloseOnBackground(onClose);
  async function save() {
    if (vault.busy || !vault.canUse()) return;
    setError("");
    try {
      const add = Object.keys(changes).filter((id) => changes[id] && !linked.has(id));
      const remove = Object.keys(changes).filter((id) => !changes[id] && linked.has(id));
      if (!add.length && !remove.length) { onClose(); return; }
       const saved = groupId ? await vault.changeServiceItems(groupId, add, remove) : await vault.changeProjectItems(projectId, add, remove);
       if (saved) onClose();
      else setError("Không thể lưu liên kết. Hãy mở khóa lại để tải dữ liệu mới nhất.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu liên kết."); }
  }
  const count = Object.keys(changes).filter((id) => changes[id] !== linked.has(id)).length;
  return <PrivateSheet title="Liên kết dữ liệu" className="project-link-sheet" onClose={onClose} error={error}>
    <p className="form-help">Chọn dữ liệu để dùng trong {groupId ? "nhóm dịch vụ" : "Project"}. Mục gốc không bị sao chép hoặc xóa.</p>
    <div className="project-filters"><input aria-label="Tìm mục trong toàn Vault" placeholder="Tìm dữ liệu…" value={query} onChange={(event) => setQuery(event.target.value)} />
      <select aria-label="Lọc loại dữ liệu" value={type} onChange={(event) => setType(event.target.value as VaultItemType | "all")}><option value="all">Tất cả loại dữ liệu</option>{PROJECT_ITEM_TYPES.map((entry) => <option key={entry.type} value={entry.type}>{entry.label}</option>)}</select></div>
    <div className="project-link-list">{results.map((entry) => <label className="project-link-row" key={entry.id}>
      <input type="checkbox" disabled={vault.busy} checked={changes[entry.id] ?? linked.has(entry.id)} onChange={(event) => { if (vault.canUse()) setChanges((current) => ({ ...current, [entry.id]: event.target.checked })); }} />
      <ProviderIcon label={providers.get(entry.id)?.[0] ?? entry.title} mark={(providers.get(entry.id)?.[0] ?? entry.title).slice(0, 2).toUpperCase()} />
      <span><strong>{entry.title}</strong><small>{providers.get(entry.id)?.[0] ?? ""}{providers.get(entry.id)?.[0] ? " · " : ""}{PROJECT_ITEM_TYPES.find((type) => type.type === entry.type)?.label}{linked.has(entry.id) ? " · Đã liên kết" : ""}{data.memberships.filter((membership) => membership.itemId === entry.id).length > 1 ? ` · ${data.memberships.filter((membership) => membership.itemId === entry.id).map((membership) => data.projects.find((project) => project.id === membership.projectId)?.name).filter(Boolean).join(", ")}` : ""}</small></span>
    </label>)}{!results.length && <p>Không tìm thấy mục phù hợp.</p>}</div>
    <div className="form-actions project-link-confirm"><span>{count} mục đã chọn</span><button type="button" className="primary-button" disabled={vault.busy || !count} onClick={() => void save()}>Xác nhận</button></div>
  </PrivateSheet>;
}
