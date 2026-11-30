"use client";

import { useMemo, useState } from "react";
import type { useVault } from "@/core/vault/use-vault";
import type { VaultDataV3, VaultItemType } from "@/core/vault/schema/types";
import { PrivateSheet, useCloseOnBackground } from "@/components/vault/private-item-ui";
import { buildSearchIndex, searchIndex } from "@/modules/global-search/utils/search-engine";
import { PROJECT_ITEM_TYPES } from "../utils/workspace";

export function LinkItems({ data, vault, projectId, onClose }: { data: VaultDataV3; vault: ReturnType<typeof useVault>; projectId: string; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<VaultItemType | "all">("all");
  const [changes, setChanges] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const index = useMemo(() => buildSearchIndex(data), [data]);
  const linked = new Set(data.memberships.filter((link) => link.projectId === projectId).map((link) => link.itemId));
  const results = searchIndex(index, query, { type });
  useCloseOnBackground(onClose);
  async function save() {
    if (vault.busy || !vault.canUse()) return;
    setError("");
    try {
      const add = Object.keys(changes).filter((id) => changes[id] && !linked.has(id));
      const remove = Object.keys(changes).filter((id) => !changes[id] && linked.has(id));
      if (!add.length && !remove.length) { onClose(); return; }
      if (await vault.changeProjectItems(projectId, add, remove)) onClose();
      else setError("Không thể lưu liên kết. Hãy mở khóa lại để tải dữ liệu mới nhất.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu liên kết."); }
  }
  const count = Object.keys(changes).filter((id) => changes[id] !== linked.has(id)).length;
  return <PrivateSheet title="Liên kết mục có sẵn" onClose={onClose} error={error}>
    <p className="form-help">Chọn mục để liên kết; bỏ chọn để gỡ liên kết. Mục gốc được giữ trong Vault.</p>
    <div className="project-filters"><input aria-label="Tìm mục trong toàn Vault" placeholder="Tìm trong toàn Vault…" value={query} onChange={(event) => setQuery(event.target.value)} />
      <select aria-label="Lọc loại dữ liệu" value={type} onChange={(event) => setType(event.target.value as VaultItemType | "all")}><option value="all">Tất cả loại dữ liệu</option>{PROJECT_ITEM_TYPES.map((entry) => <option key={entry.type} value={entry.type}>{entry.label}</option>)}</select></div>
    <div className="project-link-list">{results.map((entry) => <label className="project-link-row" key={entry.id}>
      <input type="checkbox" disabled={vault.busy} checked={changes[entry.id] ?? linked.has(entry.id)} onChange={(event) => { if (vault.canUse()) setChanges((current) => ({ ...current, [entry.id]: event.target.checked })); }} />
      <span><strong>{entry.title}</strong><small>{PROJECT_ITEM_TYPES.find((type) => type.type === entry.type)?.label}{linked.has(entry.id) ? " · Đã liên kết" : ""}</small></span>
    </label>)}{!results.length && <p>Không tìm thấy mục phù hợp.</p>}</div>
    <div className="form-actions"><button type="button" className="secondary-button" disabled={vault.busy} onClick={onClose}>Hủy</button><button type="button" className="primary-button" disabled={vault.busy || !count} onClick={() => void save()}>Lưu liên kết ({count})</button></div>
  </PrivateSheet>;
}
